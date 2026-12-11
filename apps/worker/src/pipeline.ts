// create_scene pipeline: plan (Sonnet), validate and fix (code and Haiku), compute transforms.
// The job loop calls this and stores the result: scene, timeline events and LLM calls.
// Assembling the .glb files (M-3) and the visual review (A-7) plug in after this.

import { computeTransforms, validateScene, type Issue, type SceneDoc, type Transform } from '@zene/scene-core'
import { footprintsOf, type CatalogEntry } from './catalog.ts'
import type { AgentEvent } from './events.ts'
import { fixScene } from './fixer.ts'
import type { LlmCall, ModelClient } from './model-client.ts'
import { planScene } from './planner.ts'
import { SCENE_BUDGET_USD, totalCost } from './pricing.ts'

export interface CreateSceneResult {
  doc: SceneDoc
  /** Short message for the user, in the language of the request. */
  reply: string
  /** Issues left after the fixer. Empty means the scene passes. */
  issues: Issue[]
  transforms: Transform[]
  events: AgentEvent[]
  calls: LlmCall[]
  costUsd: number
  /** True when the budget ran out before the fixer could run. */
  overBudget: boolean
}

/** Runs the agents for a new scene. Throws PlannerError if no valid plan comes out. */
export async function runCreateScene(input: {
  prompt: string
  catalog: readonly CatalogEntry[]
  client: ModelClient
}): Promise<CreateSceneResult> {
  const footprints = footprintsOf(input.catalog)
  const plan = await planScene(input)
  const events: AgentEvent[] = [
    {
      agent: 'planner',
      kind: 'plan',
      message: `Planned ${plan.doc.objects.length} object(s)`,
      data: { title: plan.doc.title, objects: plan.doc.objects.length, grid: plan.doc.grid },
    },
  ]
  const calls = [...plan.calls]

  let doc = plan.doc
  let issues = validateScene(doc, footprints)
  const overBudget = totalCost(calls) >= SCENE_BUDGET_USD
  if (issues.length > 0 && !overBudget) {
    const fixed = await fixScene({ doc, catalog: input.catalog, client: input.client })
    doc = fixed.doc
    issues = fixed.issues
    events.push(...fixed.events)
    calls.push(...fixed.calls)
  }

  return {
    doc,
    reply: plan.reply,
    issues,
    transforms: computeTransforms(doc, footprints),
    events,
    calls,
    costUsd: totalCost(calls),
    overBudget,
  }
}
