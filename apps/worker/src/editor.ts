// edit_scene (RF-AG-04, RF-08): Sonnet 5.5 reads the current scene and the user's message and answers
// with a patch. applyPatch keeps every other object as it was; then the validator and the fixer check
// the whole scene, the same way as when it was created.

import type Anthropic from '@anthropic-ai/sdk'
import { applyPatch, computeTransforms, type SceneDoc, type SceneObject, type ScenePatch } from '@zene/scene-core'
import { Budget } from './budget.ts'
import { catalogSummary, footprintsOf, type CatalogEntry } from './catalog.ts'
import { responseText, toLlmCall, type LlmCall, type ModelRequest } from './model-client.ts'
import { eventRecorder, reviewScene, type AgentRunOptions, type CreateSceneResult } from './pipeline.ts'
import { OBJECT_SCHEMA } from './plan-schema.ts'
import { budgetStopMessage, PlannerError } from './planner.ts'
import { totalCost } from './pricing.ts'
import { EDITOR_PROMPT, EDITOR_PROMPT_VERSION } from './prompts/editor-v1.ts'

export const EDITOR_MODEL = 'claude-sonnet-5-5'
export const EDITOR_MAX_ATTEMPTS = 3

const PATCH_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['reply', 'title', 'update', 'remove', 'add'],
  properties: {
    reply: { type: 'string' },
    title: { anyOf: [{ type: 'string' }, { type: 'null' }] },
    update: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['index', 'object'],
        properties: { index: { type: 'integer' }, object: OBJECT_SCHEMA },
      },
    },
    remove: { type: 'array', items: { type: 'integer' } },
    add: { type: 'array', items: OBJECT_SCHEMA },
  },
} as const

function buildRequest(catalog: readonly CatalogEntry[], messages: Anthropic.Beta.BetaMessageParam[]): ModelRequest {
  return {
    model: EDITOR_MODEL,
    max_tokens: 16000,
    system: [
      { type: 'text', text: EDITOR_PROMPT },
      { type: 'text', text: catalogSummary(catalog), cache_control: { type: 'ephemeral' } },
    ],
    messages,
    output_config: { effort: 'medium', format: { type: 'json_schema', schema: PATCH_SCHEMA } },
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
  }
}

function describeScene(doc: SceneDoc, message: string): string {
  const scene = {
    title: doc.title,
    grid: doc.grid,
    entrance: doc.entrance,
    walls: doc.walls,
    objects: doc.objects.map((o, index) => ({ index, ...o })),
  }
  return `Current scene:\n${JSON.stringify(scene)}\n\nUser message:\n${message}`
}

/** Reads the model's patch and applies it. Returns the errors to send back if it fails. */
function readAnswer(text: string, doc: SceneDoc): { doc: SceneDoc; reply: string; patch: ScenePatch } | { errors: string[] } {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    return { errors: ['The answer is not valid JSON'] }
  }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return { errors: ['The answer must be a JSON object'] }
  const a = raw as Record<string, unknown>
  if (typeof a.reply !== 'string' || a.reply.trim() === '') return { errors: ['reply must be a non-empty text'] }
  if (!Array.isArray(a.update) || !Array.isArray(a.remove) || !Array.isArray(a.add)) {
    return { errors: ['update, remove and add must be lists'] }
  }
  const patch: ScenePatch = {
    update: (a.update as { index: number; object: SceneObject }[]).map((u) => ({ index: u.index, changes: u.object })),
    remove: a.remove as number[],
    add: a.add as SceneObject[],
    ...(typeof a.title === 'string' && a.title.trim() !== '' ? { title: a.title } : {}),
  }
  const applied = applyPatch(doc, patch)
  return applied.ok ? { doc: applied.value, reply: a.reply, patch } : { errors: applied.errors }
}

/** Runs the agents for an edit. Throws PlannerError if no valid patch comes out. */
export async function editScene(
  input: { doc: SceneDoc; message: string; catalog: readonly CatalogEntry[] } & AgentRunOptions,
): Promise<CreateSceneResult> {
  const footprints = footprintsOf(input.catalog)
  const budget = input.budget ?? new Budget()
  const { events, record } = eventRecorder(input.emit)
  const messages: Anthropic.Beta.BetaMessageParam[] = [{ role: 'user', content: describeScene(input.doc, input.message) }]
  const calls: LlmCall[] = []
  let lastErrors: string[] = []

  for (let attempt = 1; attempt <= EDITOR_MAX_ATTEMPTS; attempt++) {
    const stop = budget.stopReason()
    if (stop) throw new PlannerError(budgetStopMessage(stop), calls)
    const res = await input.client.create(buildRequest(input.catalog, messages))
    const call = toLlmCall(EDITOR_MODEL, EDITOR_PROMPT_VERSION, res)
    calls.push(call)
    budget.record(call)
    if (res.stop_reason === 'refusal') throw new PlannerError('The model refused the edit', calls)
    if (res.stop_reason === 'max_tokens') throw new PlannerError('The edit was cut off by max_tokens', calls)

    const answer = readAnswer(responseText(res), input.doc)
    if ('errors' in answer) {
      lastErrors = answer.errors
      messages.push({ role: 'assistant', content: res.content })
      messages.push({
        role: 'user',
        content: `Your patch is not valid. Fix these errors and answer again with the full JSON:\n- ${lastErrors.join('\n- ')}`,
      })
      continue
    }

    await record({
      agent: 'planner',
      kind: 'plan',
      message: 'Planned the edit',
      data: {
        edit: true,
        version: answer.doc.version,
        objects: answer.doc.objects.length,
        updated: answer.patch.update?.length ?? 0,
        removed: answer.patch.remove?.length ?? 0,
        added: answer.patch.add?.length ?? 0,
      },
    })
    const review = await reviewScene({ doc: answer.doc, catalog: input.catalog, client: input.client, budget, record })
    calls.push(...review.calls)
    return {
      doc: review.doc,
      reply: answer.reply,
      issues: review.issues,
      transforms: computeTransforms(review.doc, footprints),
      events,
      calls,
      costUsd: totalCost(calls),
      stoppedBy: review.stoppedBy,
    }
  }
  throw new PlannerError(`No valid patch after ${EDITOR_MAX_ATTEMPTS} attempts: ${lastErrors.join('; ')}`, calls)
}
