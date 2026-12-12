// One job, start to end (RF-WRK-01): run the agents, assemble the three .glb files, upload them
// under a new version folder and point the scene to that version. Timeline events and model calls
// are stored on the way, so the cost is counted even when a later step fails.

import { buildGlbs, versionPaths } from '@zene/scene-assembler'
import type { SceneDoc } from '@zene/scene-core'
import { footprintsOf, type CatalogEntry } from './catalog.ts'
import { editScene } from './editor.ts'
import type { Emit } from './events.ts'
import { DeferJob, MAX_ATTEMPTS } from './job-errors.ts'
import { hasCredits, requestPiece, runMeshyAsset, sculptEvent, type MeshyDeps, type MeshyJobPayload } from './meshy-job.ts'
import type { PlacedPiece } from './missing-piece.ts'
import type { ModelClient } from './model-client.ts'
import { runCreateScene, type CreateSceneResult, type PlannerVersion } from './pipeline.ts'
import { PLACEHOLDER_CATALOG, withBoxes } from './placeholder.ts'
import { PlannerError } from './planner.ts'
import type { GlbUrls, Job, SceneRow, WorkerStore } from './store.ts'

/** An error that a retry cannot fix: the job fails at once. */
export class PermanentJobError extends Error {}

export interface JobDeps {
  store: WorkerStore
  client: ModelClient
  /** Planner for new scenes. v1 when missing. */
  planner?: PlannerVersion
  /** Meshy for the missing piece (MESHY_ACTIVO=true). Off when missing. */
  meshy?: MeshyDeps
}

async function catalogOf(store: WorkerStore): Promise<CatalogEntry[]> {
  const catalog = await store.loadCatalog()
  return catalog.length > 0 ? catalog : PLACEHOLDER_CATALOG
}

/** Writes each agent event to `job_events` the moment it happens, so the timeline is live (RF-AG-05). */
function emitTo(store: WorkerStore, jobId: string, sceneId: string): Emit {
  return (event) => store.addEvents(jobId, sceneId, [event])
}

/** Runs the agents and records their model calls, also when they give up. */
async function withCalls(store: WorkerStore, sceneId: string, run: () => Promise<CreateSceneResult>): Promise<CreateSceneResult> {
  try {
    const result = await run()
    await store.addLlmCalls(sceneId, result.calls)
    return result
  } catch (error) {
    if (error instanceof PlannerError) await store.addLlmCalls(sceneId, error.calls)
    throw error
  }
}

async function assembleAndUpload(store: WorkerStore, sceneId: string, doc: SceneDoc, catalog: readonly CatalogEntry[]) {
  const footprints = footprintsOf(catalog)
  const glbs = await buildGlbs(doc, footprints, withBoxes(store.assets, footprints))
  const paths = versionPaths(sceneId, doc.version)
  const urls: GlbUrls = {
    web: await store.uploadScene(paths.web, glbs.web),
    ar: await store.uploadScene(paths.ar, glbs.ar),
    export: await store.uploadScene(paths.export, glbs.export),
  }
  return { urls, missing: glbs.missing }
}

async function publish(
  deps: JobDeps,
  job: Job,
  scene: SceneRow,
  catalog: readonly CatalogEntry[],
  result: Pick<CreateSceneResult, 'doc' | 'reply' | 'issues' | 'costUsd'>,
  userMessageId: string | null,
): Promise<void> {
  const { store } = deps
  const { urls, missing } = await assembleAndUpload(store, scene.id, result.doc, catalog)
  await store.addEvents(job.id, scene.id, [
    {
      agent: 'validator',
      kind: 'plan',
      message: `Built 3 .glb files with ${result.doc.objects.length} object(s)`,
      data: { step: 'build', version: result.doc.version, objects: result.doc.objects.length, files: 3, missing },
    },
  ])
  const agentMessageId = result.reply ? await store.addMessage(scene.id, 'agent', result.reply, result.doc.version) : null
  await store.publishVersion({
    sceneId: scene.id,
    doc: result.doc,
    urls,
    costUsd: scene.cost_usd + result.costUsd,
    messageId: userMessageId ?? agentMessageId,
  })
  await store.addEvents(job.id, scene.id, [
    {
      agent: 'reviewer',
      kind: 'done',
      message: `Version ${result.doc.version} is ready`,
      data: {
        version: result.doc.version,
        objects: result.doc.objects.length,
        issues: result.issues.length,
        missing,
        cost_usd: Number(result.costUsd.toFixed(6)),
      },
    },
  ])
}

function requireScene(job: Job): string {
  if (!job.scene_id) throw new PermanentJobError(`Job ${job.kind} has no scene`)
  return job.scene_id
}

async function createScene(deps: JobDeps, job: Job): Promise<void> {
  const sceneId = requireScene(job)
  const { store, client } = deps
  const scene = await store.getScene(sceneId)
  await store.setSceneStatus(sceneId, 'running')
  const catalog = await catalogOf(store)
  const emit = emitTo(store, job.id, sceneId)
  // The planner is offered the missing piece only while today's Meshy credits leave room for one.
  const meshyOn = deps.meshy ? await hasCredits(deps.meshy) : false
  const result = await withCalls(store, sceneId, () =>
    runCreateScene({ prompt: scene.prompt, catalog, client, emit, planner: deps.planner, meshy: meshyOn }),
  )
  // With Meshy set up but no credits left today, the timeline says why no piece was made (RNF-MSH-01).
  if (deps.meshy && !meshyOn) await emit(sculptEvent('unavailable', '', 'cap')).catch(() => undefined)
  const userMessageId = await store.addMessage(sceneId, 'user', scene.prompt, null)
  // The piece is requested before the version is published, so the timeline reads in order.
  const sculpt = result.piece && deps.meshy ? await safeRequest(deps.meshy, emit, result.piece) : null
  await publish(deps, job, scene, result.catalog ?? catalog, result, userMessageId)
  if (sculpt && deps.meshy) await safeEnqueue(deps.meshy, emit, sceneId, sculpt)
}

/** A Meshy or database problem while asking for the piece leaves it a box; the scene goes on. */
async function safeRequest(m: MeshyDeps, emit: Emit, piece: PlacedPiece): Promise<MeshyJobPayload | null> {
  try {
    return await requestPiece(m, emit, piece)
  } catch (error) {
    console.warn(`Meshy request for ${piece.assetId} failed: ${error instanceof Error ? error.message : String(error)}`)
    await emit(sculptEvent('skipped', piece.label, 'error')).catch(() => undefined)
    return null
  }
}

/** Runs after publish: a failure here must not retry the whole job (version 1 already exists). */
async function safeEnqueue(m: MeshyDeps, emit: Emit, sceneId: string, payload: MeshyJobPayload): Promise<void> {
  try {
    await m.store.enqueueJob('meshy_asset', sceneId, { ...payload })
  } catch (error) {
    console.warn(`Meshy job for ${payload.asset_id} not queued: ${error instanceof Error ? error.message : String(error)}`)
    await emit(sculptEvent('skipped', payload.label, 'error')).catch(() => undefined)
  }
}

async function editExisting(deps: JobDeps, job: Job): Promise<void> {
  const sceneId = requireScene(job)
  const { store, client } = deps
  const message = job.payload.message
  if (typeof message !== 'string' || message.trim() === '') throw new PermanentJobError('edit_scene needs payload.message')
  const scene = await store.getScene(sceneId)
  if (!scene.doc) throw new PermanentJobError('The scene has no document to edit yet')
  await store.setSceneStatus(sceneId, 'running')
  const catalog = await catalogOf(store)
  const doc = scene.doc
  const emit = emitTo(store, job.id, sceneId)
  const result = await withCalls(store, sceneId, () => editScene({ doc, message, catalog, client, emit }))
  const messageId = typeof job.payload.message_id === 'string' ? job.payload.message_id : null
  await publish(deps, job, scene, catalog, result, messageId)
}

/** RF-WRK-03: same scene, new version, no model calls (after Meshy delivers an asset). */
async function rebuild(deps: JobDeps, job: Job): Promise<void> {
  const sceneId = requireScene(job)
  const scene = await deps.store.getScene(sceneId)
  if (!scene.doc) throw new PermanentJobError('The scene has no document to rebuild')
  await deps.store.setSceneStatus(sceneId, 'running')
  const catalog = await catalogOf(deps.store)
  const doc: SceneDoc = { ...scene.doc, version: Math.max(scene.version, scene.doc.version) + 1 }
  await publish(deps, job, scene, catalog, { doc, reply: '', issues: [], costUsd: 0 }, null)
}

/**
 * The rebuild after Meshy: the scene already has a good version, so the last failed attempt puts it
 * back to ready and the timeline says the piece stays a box, instead of failing the scene.
 */
async function rebuildWithPiece(deps: JobDeps, job: Job): Promise<void> {
  try {
    await rebuild(deps, job)
  } catch (error) {
    if (error instanceof DeferJob || (job.attempt < MAX_ATTEMPTS && !(error instanceof PermanentJobError))) throw error
    const sceneId = requireScene(job)
    console.warn(`Rebuild with the Meshy piece failed: ${error instanceof Error ? error.message : String(error)}`)
    const label = typeof job.payload.label === 'string' ? job.payload.label : ''
    await deps.store.setSceneStatus(sceneId, 'ready')
    await deps.store.addEvents(job.id, sceneId, [sculptEvent('skipped', label, 'error')])
  }
}

export async function runJob(job: Job, deps: JobDeps): Promise<void> {
  switch (job.kind) {
    case 'create_scene':
      return createScene(deps, job)
    case 'edit_scene':
      return editExisting(deps, job)
    case 'rebuild':
      return job.payload.reason === 'meshy' ? rebuildWithPiece(deps, job) : rebuild(deps, job)
    case 'meshy_asset': {
      const sceneId = requireScene(job)
      return runMeshyAsset(job, deps.meshy, emitTo(deps.store, job.id, sceneId))
    }
  }
}
