// Spend caps of one job (RNF-AG-01): 0.25 USD and 8 model turns. Every agent of the job shares one
// Budget and asks it before each model call; when it runs out, the agent stops and the job publishes
// the best scene it has, the same way for both caps.

import type { LlmCall } from './model-client.ts'
import { SCENE_BUDGET_USD, totalCost } from './pricing.ts'

/** Cap of model calls per job, all agents together. */
export const MAX_TURNS = 8

export type StopReason = 'turns' | 'cost'

export class Budget {
  readonly calls: LlmCall[] = []
  readonly maxTurns: number
  readonly maxUsd: number

  constructor(limits: { maxTurns?: number; maxUsd?: number } = {}) {
    this.maxTurns = limits.maxTurns ?? MAX_TURNS
    this.maxUsd = limits.maxUsd ?? SCENE_BUDGET_USD
  }

  record(call: LlmCall): void {
    this.calls.push(call)
  }

  get turns(): number {
    return this.calls.length
  }

  get costUsd(): number {
    return totalCost(this.calls)
  }

  /** Why no other model call may start, or null while there is room for one. */
  stopReason(): StopReason | null {
    if (this.turns >= this.maxTurns) return 'turns'
    if (this.costUsd >= this.maxUsd) return 'cost'
    return null
  }
}
