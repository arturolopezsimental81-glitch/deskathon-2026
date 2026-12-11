import { describe, expect, it } from 'vitest'
import { Budget, MAX_TURNS } from './budget.ts'
import type { LlmCall } from './model-client.ts'

const call = (outputTokens = 100): LlmCall => ({
  model: 'claude-haiku-5-5',
  promptVersion: 'test',
  inputTokens: 100,
  outputTokens,
  cacheReadTokens: 0,
  cacheWriteTokens: 0,
})

describe('RNF-AG-01 Budget', () => {
  it('RNF-AG-01 allows 8 model turns per job and stops at the eighth', () => {
    const budget = new Budget()
    expect(MAX_TURNS).toBe(8)
    for (let i = 0; i < 7; i++) budget.record(call())
    expect(budget.stopReason()).toBeNull()
    budget.record(call())
    expect(budget.turns).toBe(8)
    expect(budget.stopReason()).toBe('turns')
  })

  it('RNF-AG-01 stops when the job reaches 0.25 USD', () => {
    const budget = new Budget()
    // 600,000 Haiku 5.5 output tokens at 0.5 USD per million is 0.30 USD.
    budget.record(call(600_000))
    expect(budget.costUsd).toBeGreaterThan(0.25)
    expect(budget.stopReason()).toBe('cost')
  })
})
