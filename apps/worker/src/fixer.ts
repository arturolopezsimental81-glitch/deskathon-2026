// Validator loop (RF-AG-03): code checks the scene, Haiku 5.5 fixes what the validator reports, up to
// 3 rounds or until the job's budget runs out. Each round leaves a `reject` event from the Revisor and,
// when the answer is usable, a `fix` event from the Constructor: this is the "rejected, then fixed"
// moment the timeline and the video show (RF-02).

import type Anthropic from '@anthropic-ai/sdk'
import { parseSceneDoc, validateScene, type Issue, type SceneDoc } from '@zene/scene-core'
import { Budget, type StopReason } from './budget.ts'
import { catalogSummary, footprintsOf, type CatalogEntry } from './catalog.ts'
import { noEmit, type AgentEvent, type Emit } from './events.ts'
import { responseText, toLlmCall, type LlmCall, type ModelClient, type ModelRequest } from './model-client.ts'
import { OBJECT_SCHEMA } from './plan-schema.ts'
import { FIXER_PROMPT, FIXER_PROMPT_VERSION } from './prompts/fixer-v1.ts'

export const FIXER_MODEL = 'claude-haiku-5-5'
export const FIXER_MAX_ROUNDS = 3

const FIX_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['objects'],
  properties: { objects: { type: 'array', items: OBJECT_SCHEMA } },
} as const

export interface FixResult {
  /** The best scene reached. It may still have issues if the rounds ran out. */
  doc: SceneDoc
  /** Issues left after the last round. Empty means the scene passes. */
  issues: Issue[]
  events: AgentEvent[]
  calls: LlmCall[]
  /** Set when the budget ended the rounds while issues remained. */
  stoppedBy: StopReason | null
}

function buildRequest(catalog: readonly CatalogEntry[], messages: Anthropic.Beta.BetaMessageParam[]): ModelRequest {
  return {
    model: FIXER_MODEL,
    max_tokens: 16000,
    system: [
      { type: 'text', text: FIXER_PROMPT },
      { type: 'text', text: catalogSummary(catalog), cache_control: { type: 'ephemeral' } },
    ],
    messages,
    output_config: { effort: 'medium', format: { type: 'json_schema', schema: FIX_SCHEMA } },
  }
}

function describeScene(doc: SceneDoc, issues: Issue[]): string {
  const scene = { grid: doc.grid, entrance: doc.entrance, walls: doc.walls, objects: doc.objects }
  const list = issues.map((i) => `- ${i.type} (objects ${i.objects.join(', ')}): ${i.message}`).join('\n')
  return `Scene:\n${JSON.stringify(scene)}\n\nIssues found by the validator:\n${list}`
}

/** Reads the fixer's answer into a new scene. Only `objects` can change. */
function readAnswer(text: string, doc: SceneDoc): { doc: SceneDoc } | { errors: string[] } {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    return { errors: ['The answer is not valid JSON'] }
  }
  if (typeof raw !== 'object' || raw === null || !('objects' in raw)) {
    return { errors: ['The answer must be a JSON object with objects'] }
  }
  const parsed = parseSceneDoc({ ...doc, objects: (raw as { objects: unknown }).objects })
  return parsed.ok ? { doc: parsed.value } : { errors: parsed.errors }
}

export async function fixScene(input: {
  doc: SceneDoc
  catalog: readonly CatalogEntry[]
  client: ModelClient
  budget?: Budget
  emit?: Emit
}): Promise<FixResult> {
  const footprints = footprintsOf(input.catalog)
  const budget = input.budget ?? new Budget()
  const emit = input.emit ?? noEmit
  const events: AgentEvent[] = []
  const record = async (e: AgentEvent) => {
    events.push(e)
    await emit(e)
  }
  const calls: LlmCall[] = []
  const messages: Anthropic.Beta.BetaMessageParam[] = []
  let doc = input.doc
  let issues = validateScene(doc, footprints)
  let stoppedBy: StopReason | null = null

  for (let round = 1; round <= FIXER_MAX_ROUNDS && issues.length > 0; round++) {
    stoppedBy = budget.stopReason()
    if (stoppedBy) break
    await record({
      agent: 'reviewer',
      kind: 'reject',
      message: `${issues.length} issue(s) in round ${round}`,
      data: { round, issues: issues.map(({ type, objects }) => ({ type, objects })) },
    })
    messages.push({ role: 'user', content: describeScene(doc, issues) })

    const res = await input.client.create(buildRequest(input.catalog, messages))
    const call = toLlmCall(FIXER_MODEL, FIXER_PROMPT_VERSION, res)
    calls.push(call)
    budget.record(call)
    if (res.stop_reason === 'refusal' || res.stop_reason === 'max_tokens') break
    messages.push({ role: 'assistant', content: res.content })

    const answer = readAnswer(responseText(res), doc)
    if ('errors' in answer) {
      messages.push({ role: 'user', content: `Your answer is not valid:\n- ${answer.errors.join('\n- ')}` })
      continue
    }
    const before = issues.length
    doc = answer.doc
    issues = validateScene(doc, footprints)
    await record({
      agent: 'validator',
      kind: 'fix',
      message: `Fixed ${Math.max(0, before - issues.length)} of ${before} issue(s)`,
      data: { round, fixed: Math.max(0, before - issues.length), remaining: issues.length },
    })
  }
  if (issues.length > 0 && !stoppedBy) stoppedBy = budget.stopReason()
  return { doc, issues, events, calls, stoppedBy }
}
