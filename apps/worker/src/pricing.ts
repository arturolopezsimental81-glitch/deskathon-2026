// LLM cost per call, for `llm_calls`, the cost cap (RNF-AG-01) and the numbers at the end of the video.

import type { LlmCall } from './model-client.ts'

/** Cap of LLM spend per scene, in USD (RNF-AG-01). */
export const SCENE_BUDGET_USD = 0.25

/**
 * USD per million tokens, Claude API list prices. Cache writes (5 minute TTL) cost 1.25x input.
 * Haiku 5.5 prices apply to prompts up to 100K tokens; its cache read price is assumed at 10% of input.
 */
const PRICES: Record<string, { input: number; output: number; cacheRead: number }> = {
  'claude-sonnet-5-5': { input: 2, output: 10, cacheRead: 0.1 },
  'claude-haiku-5-5': { input: 0.1, output: 0.5, cacheRead: 0.01 },
}

export function callCost(c: LlmCall): number {
  const p = PRICES[c.model]
  if (!p) throw new Error(`No price for model ${c.model}`)
  return (c.inputTokens * p.input + c.cacheWriteTokens * p.input * 1.25 + c.cacheReadTokens * p.cacheRead + c.outputTokens * p.output) / 1e6
}

export function totalCost(calls: readonly LlmCall[]): number {
  return calls.reduce((sum, c) => sum + callCost(c), 0)
}
