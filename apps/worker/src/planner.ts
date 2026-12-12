// Planner agent: turns the user's request into a SceneDoc. Sonnet 5.5 plans; parseSceneDoc checks the
// answer, and an invalid answer goes back to the model with the errors (RNF-AG-02).

import type Anthropic from '@anthropic-ai/sdk'
import { LIMITS, parseSceneDoc, type SceneDoc } from '@zene/scene-core'
import { Budget, type StopReason } from './budget.ts'
import { catalogSummary, type CatalogEntry } from './catalog.ts'
import { MISSING_PIECE_PROMPT, MISSING_PIECE_SCHEMA, namedPieces, readMissingPiece, type MissingPiece } from './missing-piece.ts'
import { PLAN_SCHEMA } from './plan-schema.ts'
import { responseText, toLlmCall, type LlmCall, type ModelClient, type ModelRequest } from './model-client.ts'
import { PLANNER_PROMPT, PLANNER_PROMPT_VERSION } from './prompts/planner-v1.ts'

export const PLANNER_MODEL = 'claude-sonnet-5-5'
/** First answer plus two corrections. */
export const PLANNER_MAX_ATTEMPTS = 3

export interface PlanResult {
  doc: SceneDoc
  /** Short message for the user, in the language of the request (RF-AG-07). */
  reply: string
  calls: LlmCall[]
  /** The piece the catalog lacks, when Meshy is on and the planner asked for one (RF-MSH-01). */
  piece: MissingPiece | null
}

/** With Meshy on, the plan may carry one `missing_piece` (null when the catalog is enough). */
export const PLAN_SCHEMA_WITH_PIECE = {
  ...PLAN_SCHEMA,
  required: [...PLAN_SCHEMA.required, 'missing_piece'],
  properties: { ...PLAN_SCHEMA.properties, missing_piece: MISSING_PIECE_SCHEMA },
} as const

export class PlannerError extends Error {
  readonly calls: LlmCall[]
  constructor(message: string, calls: LlmCall[]) {
    super(message)
    this.name = 'PlannerError'
    this.calls = calls
  }
}

/** Why a planner or editor gave up before its next attempt. */
export function budgetStopMessage(stop: StopReason): string {
  return stop === 'turns' ? 'The job used all its model turns' : 'The job reached its cost cap'
}

function buildRequest(catalog: readonly CatalogEntry[], messages: Anthropic.Beta.BetaMessageParam[], withPiece: boolean): ModelRequest {
  return {
    model: PLANNER_MODEL,
    max_tokens: 16000,
    system: [
      { type: 'text', text: withPiece ? PLANNER_PROMPT + MISSING_PIECE_PROMPT : PLANNER_PROMPT },
      { type: 'text', text: catalogSummary(catalog), cache_control: { type: 'ephemeral' } },
    ],
    messages,
    output_config: { effort: 'medium', format: { type: 'json_schema', schema: withPiece ? PLAN_SCHEMA_WITH_PIECE : PLAN_SCHEMA } },
    // A policy decline on Sonnet 5.5 is retried on the fallback model inside the same call.
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
  }
}

/** Reads the model's JSON answer into a SceneDoc. Returns the errors to send back if it fails. */
function readAnswer(text: string, prompt: string): { doc: SceneDoc; reply: string; piece: MissingPiece | null } | { errors: string[] } {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    return { errors: ['The answer is not valid JSON'] }
  }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return { errors: ['The answer must be a JSON object'] }
  }
  const { reply, missing_piece, ...scene } = raw as Record<string, unknown>
  const parsed = parseSceneDoc({ ...scene, version: 1, prompt })
  const errors = parsed.ok ? [] : [...parsed.errors]
  if (typeof reply !== 'string' || reply.trim() === '') errors.push('reply must be a non-empty text')
  if (!parsed.ok || errors.length > 0) return { errors }
  return { doc: parsed.value, reply: reply as string, piece: readMissingPiece(missing_piece) }
}

const withPieceOrNull = (piece: MissingPiece | null, on: boolean | undefined) => (on === true ? piece : null)

/**
 * The request named a Meshy piece that the catalog already has, and the plan used a stand-in
 * (RF-MSH-01). The correction names the asset so the model can put it in.
 */
function namedPieceNote(left: readonly CatalogEntry[], withPiece: boolean): string {
  const list = left.map((e) => `- ${e.name ?? e.id}: ${e.id} (${e.footprint.w}x${e.footprint.d} cells, ${e.footprint.height} m)`)
  const piece = withPiece ? ' Set missing_piece to null if it describes the same piece.' : ''
  return [
    'The request names a piece that the catalog already has, and your plan does not use it:',
    ...list,
    `Put that asset in objects where the request says, instead of a stand-in, and keep every rule.${piece} Answer again with the full JSON.`,
  ].join('\n')
}

export async function planScene(input: {
  prompt: string
  catalog: readonly CatalogEntry[]
  client: ModelClient
  budget?: Budget
  /** Lets the planner ask for one missing piece (Meshy on). */
  withPiece?: boolean
}): Promise<PlanResult> {
  const prompt = input.prompt.trim().slice(0, LIMITS.prompt)
  const budget = input.budget ?? new Budget()
  const messages: Anthropic.Beta.BetaMessageParam[] = [{ role: 'user', content: prompt }]
  const calls: LlmCall[] = []
  let lastErrors: string[] = []
  const named = namedPieces(prompt, input.catalog)
  let askedForNamed = false

  for (let attempt = 1; attempt <= PLANNER_MAX_ATTEMPTS; attempt++) {
    const stop = budget.stopReason()
    if (stop) throw new PlannerError(budgetStopMessage(stop), calls)
    const withPiece = input.withPiece === true
    const res = await input.client.create(buildRequest(input.catalog, messages, withPiece))
    const call = toLlmCall(PLANNER_MODEL, withPiece ? `${PLANNER_PROMPT_VERSION}+meshy` : PLANNER_PROMPT_VERSION, res)
    calls.push(call)
    budget.record(call)

    if (res.stop_reason === 'refusal') throw new PlannerError('The model refused the request', calls)
    if (res.stop_reason === 'max_tokens') throw new PlannerError('The plan was cut off by max_tokens', calls)

    const answer = readAnswer(responseText(res), prompt)
    if ('doc' in answer) {
      const left = named.filter((e) => !answer.doc.objects.some((o) => o.asset === e.id))
      const canAsk = !askedForNamed && attempt < PLANNER_MAX_ATTEMPTS && budget.stopReason() === null
      if (left.length === 0 || !canAsk) {
        return { doc: answer.doc, reply: answer.reply, calls, piece: withPieceOrNull(answer.piece, input.withPiece) }
      }
      askedForNamed = true
      messages.push({ role: 'assistant', content: res.content })
      messages.push({ role: 'user', content: namedPieceNote(left, withPiece) })
      continue
    }

    lastErrors = answer.errors
    messages.push({ role: 'assistant', content: res.content })
    messages.push({
      role: 'user',
      content: `Your answer is not valid. Fix these errors and answer again with the full JSON:\n- ${lastErrors.join('\n- ')}`,
    })
  }
  throw new PlannerError(`No valid plan after ${PLANNER_MAX_ATTEMPTS} attempts: ${lastErrors.join('; ')}`, calls)
}
