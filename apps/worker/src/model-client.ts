// The part of the Anthropic SDK the agents need. Tests pass a fake; production passes `anthropicClient()`.

import type Anthropic from '@anthropic-ai/sdk'

export type ModelRequest = Anthropic.Beta.MessageCreateParamsNonStreaming
export type ModelResponse = Pick<Anthropic.Beta.BetaMessage, 'stop_reason' | 'content'> & {
  usage: Pick<
    Anthropic.Beta.BetaUsage,
    'input_tokens' | 'output_tokens' | 'cache_read_input_tokens' | 'cache_creation_input_tokens'
  >
}

export interface ModelClient {
  create(req: ModelRequest): Promise<ModelResponse>
}

export function anthropicClient(client: Anthropic): ModelClient {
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

export function toLlmCall(model: string, promptVersion: string, res: ModelResponse): LlmCall {
  return {
    model,
    promptVersion,
    inputTokens: res.usage.input_tokens,
    outputTokens: res.usage.output_tokens,
    cacheReadTokens: res.usage.cache_read_input_tokens ?? 0,
    cacheWriteTokens: res.usage.cache_creation_input_tokens ?? 0,
  }
}

/** Joins the text blocks of a response. Thinking and other blocks are skipped. */
export function responseText(res: ModelResponse): string {
  return res.content.flatMap((b) => (b.type === 'text' ? [b.text] : [])).join('')
}
