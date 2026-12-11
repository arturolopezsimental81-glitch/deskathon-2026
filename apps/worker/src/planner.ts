// Planner agent: turns the user's request into a SceneDoc. Sonnet 5.5 plans; parseSceneDoc checks the
// answer, and an invalid answer goes back to the model with the errors (RNF-AG-02).

import type Anthropic from '@anthropic-ai/sdk'
import { LIMITS, parseSceneDoc, type SceneDoc } from '@zene/scene-core'
import { catalogSummary, type CatalogEntry } from './catalog.ts'
import { PLAN_SCHEMA } from './plan-schema.ts'
import { PLANNER_PROMPT, PLANNER_PROMPT_VERSION } from './prompts/planner-v1.ts'

export const PLANNER_MODEL = 'claude-sonnet-5-5'
/** First answer plus two corrections. */
export const PLANNER_MAX_ATTEMPTS = 3

type Request = Anthropic.Beta.MessageCreateParamsNonStreaming
export type PlannerResponse = Pick<Anthropic.Beta.BetaMessage, 'stop_reason' | 'content'> & {
  usage: Pick<
    Anthropic.Beta.BetaUsage,
    'input_tokens' | 'output_tokens' | 'cache_read_input_tokens' | 'cache_creation_input_tokens'
  >
}

/** The part of the SDK the planner needs. Tests pass a fake; production passes `anthropicClient()`. */
export interface PlannerClient {
  create(req: Request): Promise<PlannerResponse>
}

export function anthropicClient(client: Anthropic): PlannerClient {
  return { create: (req) => client.beta.messages.create(req) }
}

/** One model call, kept so the harness can write `llm_calls` and enforce the cost cap (A-4). */
export interface LlmCall {
  model: string
  promptVersion: string
  inputTokens: number
  outputTokens: number
  cacheReadTokens: number
  cacheWriteTokens: number
}

export interface PlanResult {
  doc: SceneDoc
  /** Short message for the user, in the language of the request (RF-AG-07). */
  reply: string
  calls: LlmCall[]
}

export class PlannerError extends Error {
  readonly calls: LlmCall[]
  constructor(message: string, calls: LlmCall[]) {
    super(message)
    this.name = 'PlannerError'
    this.calls = calls
  }
}

function buildRequest(catalog: readonly CatalogEntry[], messages: Anthropic.Beta.BetaMessageParam[]): Request {
  return {
    model: PLANNER_MODEL,
    max_tokens: 16000,
    system: [
      { type: 'text', text: PLANNER_PROMPT },
      { type: 'text', text: catalogSummary(catalog), cache_control: { type: 'ephemeral' } },
    ],
    messages,
    output_config: { effort: 'medium', format: { type: 'json_schema', schema: PLAN_SCHEMA } },
    // A policy decline on Sonnet 5.5 is retried on the fallback model inside the same call.
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
  }
}

/** Reads the model's JSON answer into a SceneDoc. Returns the errors to send back if it fails. */
function readAnswer(text: string, prompt: string): { doc: SceneDoc; reply: string } | { errors: string[] } {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    return { errors: ['The answer is not valid JSON'] }
  }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return { errors: ['The answer must be a JSON object'] }
  }
  const { reply, ...scene } = raw as Record<string, unknown>
  const parsed = parseSceneDoc({ ...scene, version: 1, prompt })
  const errors = parsed.ok ? [] : [...parsed.errors]
  if (typeof reply !== 'string' || reply.trim() === '') errors.push('reply must be a non-empty text')
  if (!parsed.ok || errors.length > 0) return { errors }
  return { doc: parsed.value, reply: reply as string }
}

export async function planScene(input: {
  prompt: string
  catalog: readonly CatalogEntry[]
  client: PlannerClient
}): Promise<PlanResult> {
  const prompt = input.prompt.trim().slice(0, LIMITS.prompt)
  const messages: Anthropic.Beta.BetaMessageParam[] = [{ role: 'user', content: prompt }]
  const calls: LlmCall[] = []
  let lastErrors: string[] = []

  for (let attempt = 1; attempt <= PLANNER_MAX_ATTEMPTS; attempt++) {
    const res = await input.client.create(buildRequest(input.catalog, messages))
    calls.push({
      model: PLANNER_MODEL,
      promptVersion: PLANNER_PROMPT_VERSION,
      inputTokens: res.usage.input_tokens,
      outputTokens: res.usage.output_tokens,
      cacheReadTokens: res.usage.cache_read_input_tokens ?? 0,
      cacheWriteTokens: res.usage.cache_creation_input_tokens ?? 0,
    })

    if (res.stop_reason === 'refusal') throw new PlannerError('The model refused the request', calls)
    if (res.stop_reason === 'max_tokens') throw new PlannerError('The plan was cut off by max_tokens', calls)

    const text = res.content.flatMap((b) => (b.type === 'text' ? [b.text] : [])).join('')
    const answer = readAnswer(text, prompt)
    if ('doc' in answer) return { doc: answer.doc, reply: answer.reply, calls }

    lastErrors = answer.errors
    messages.push({ role: 'assistant', content: res.content })
    messages.push({
      role: 'user',
      content: `Your answer is not valid. Fix these errors and answer again with the full JSON:\n- ${lastErrors.join('\n- ')}`,
    })
  }
  throw new PlannerError(`No valid plan after ${PLANNER_MAX_ATTEMPTS} attempts: ${lastErrors.join('; ')}`, calls)
}
