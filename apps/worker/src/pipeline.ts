// create_scene pipeline: plan (Sonnet), match the catalog, validate and fix (code and Haiku), compute
// transforms. Every step writes its timeline event as soon as it happens (RF-AG-05), and all model
// calls share one Budget (RNF-AG-01). The job loop assembles the .glb files after this.

import { computeTransforms, validateScene, type Issue, type SceneDoc, type Transform } from '@zene/scene-core'
import { Budget, type StopReason } from './budget.ts'
import { footprintsOf, type CatalogEntry } from './catalog.ts'
import { noEmit, type AgentEvent, type Emit } from './events.ts'
import { fixScene } from './fixer.ts'
import type { LlmCall, ModelClient } from './model-client.ts'
import { placePiece, type PlacedPiece } from './missing-piece.ts'
import { planScene } from './planner.ts'
import { planSceneWithTools } from './planner-tools.ts'

/** v1 answers with one JSON object; v2 works with tools (A-3). */
export type PlannerVersion = 'v1' | 'v2'
import { totalCost } from './pricing.ts'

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
  /** Set when a cap (8 turns or 0.25 USD) ended the work with issues left. */
  stoppedBy: StopReason | null
  /** The missing piece, when the planner asked for one and it is still in the scene (RF-MSH-01). */
  piece?: PlacedPiece
  /** The catalog the scene was checked with: the job's catalog plus the missing piece. */
  catalog?: CatalogEntry[]
}

/** What every agent run gets besides its own input. */
export interface AgentRunOptions {
  client: ModelClient
  /** Shared caps of the job. A new one when missing. */
  budget?: Budget
  /** Writes each event as it happens. */
  emit?: Emit
}

/** Collects the events of a run and writes each one as it happens. */
export function eventRecorder(emit: Emit = noEmit) {
  const events: AgentEvent[] = []
  return {
    events,
    record: async (e: AgentEvent) => {
      events.push(e)
      await emit(e)
    },
  }
}

/**
 * The steps after a plan or an edit, shared by create and edit: the Buscador matches the catalog,
 * the Revisor checks the scene, and when it rejects it the Constructor fixes it (fixScene). The
 * Revisor always leaves one 'check' event, also when there was nothing to fix.
 */
export async function reviewScene(input: {
  doc: SceneDoc
  catalog: readonly CatalogEntry[]
  client: ModelClient
  budget: Budget
  record: (e: AgentEvent) => Promise<void>
}): Promise<{ doc: SceneDoc; issues: Issue[]; calls: LlmCall[]; stoppedBy: StopReason | null }> {
  const footprints = footprintsOf(input.catalog)
  const assets = new Set(input.doc.objects.map((o) => o.asset))
  const missing = [...assets].filter((id) => !footprints.has(id))
  await input.record({
    agent: 'placer',
    kind: 'plan',
    message: `Matched ${assets.size - missing.length} of ${assets.size} asset(s) with the catalog`,
    data: { step: 'search', objects: input.doc.objects.length, assets: assets.size, missing },
  })

  let doc = input.doc
  let issues = validateScene(doc, footprints)
  let calls: LlmCall[] = []
  let stoppedBy: StopReason | null = null
  let rounds = 0
  if (issues.length > 0) {
    const fixed = await fixScene({ doc, catalog: input.catalog, client: input.client, budget: input.budget, emit: input.record })
    doc = fixed.doc
    issues = fixed.issues
    calls = fixed.calls
    stoppedBy = fixed.stoppedBy
    rounds = fixed.events.filter((e) => e.kind === 'reject').length
  }
  await input.record({
    agent: 'reviewer',
    kind: 'plan',
    message: issues.length === 0 ? `Checked ${doc.objects.length} object(s), no issues` : `${issues.length} issue(s) left`,
    data: {
      step: 'check',
      objects: doc.objects.length,
      issues: issues.length,
      types: [...new Set(issues.map((i) => i.type))],
      rounds,
      stopped: stoppedBy,
    },
  })
  return { doc, issues, calls, stoppedBy }
}

/** Runs the agents for a new scene. Throws PlannerError if no valid plan comes out. */
export async function runCreateScene(
  input: { prompt: string; catalog: readonly CatalogEntry[]; planner?: PlannerVersion; meshy?: boolean } & AgentRunOptions,
): Promise<CreateSceneResult> {
  const budget = input.budget ?? new Budget()
  const { events, record } = eventRecorder(input.emit)
  const planInput = { prompt: input.prompt, catalog: input.catalog, client: input.client, budget }
  // The missing piece (Meshy) works with planner v1, the default.
  const plan =
    input.planner === 'v2' ? await planSceneWithTools(planInput) : { ...(await planScene({ ...planInput, withPiece: input.meshy })), tools: undefined }
  const placed = plan.piece ? placePiece(plan.doc, input.catalog, plan.piece) : null
  const planDoc = placed?.doc ?? plan.doc
  const catalog = placed?.catalog ?? [...input.catalog]
  await record({
    agent: 'planner',
    kind: 'plan',
    message: `Planned ${planDoc.objects.length} object(s)`,
    data: {
      title: planDoc.title,
      objects: planDoc.objects.length,
      grid: planDoc.grid,
      ...(plan.tools ? { tools: plan.tools } : {}),
    },
  })

  const review = await reviewScene({ doc: planDoc, catalog, client: input.client, budget, record })
  const calls = [...plan.calls, ...review.calls]
  // The fixer may have dropped the piece: then there is nothing to ask Meshy for.
  const piece = placed && review.doc.objects.some((o) => o.asset === placed.piece.assetId) ? placed.piece : undefined
  return {
    doc: review.doc,
    reply: plan.reply,
    issues: review.issues,
    transforms: computeTransforms(review.doc, footprintsOf(catalog)),
    events,
    calls,
    costUsd: totalCost(calls),
    stoppedBy: review.stoppedBy,
    ...(piece ? { piece } : {}),
    catalog,
  }
}
