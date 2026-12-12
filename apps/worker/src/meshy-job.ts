// RF-MSH-01, RF-MSH-02, RNF-MSH-01: the missing piece, from request to rebuild.
// 1. requestPiece (inside create_scene): checks the daily credit cap, saves the catalog row with the
//    planned footprint (the scene shows a box until the file exists), reserves the `meshy_tasks` row
//    and returns the payload of the `meshy_asset` job, which run-job queues after publishing.
// 2. runMeshyAsset (the `meshy_asset` job): starts the Meshy task, then checks it once per run and
//    defers itself (DeferJob) while Meshy works, so other scenes are never blocked. When the model is
//    ready it is imported to the catalog and a `rebuild` job publishes a version with the real piece.
// A Meshy problem never fails the scene: the piece stays a box and the timeline says why.

import type { Footprint } from '@zene/scene-core'
import type { Emit } from './events.ts'
import { MESHY_CREDITS_PER_PIECE, MeshyError, type MeshyClient } from './meshy-client.ts'
import { importMeshyGlb } from './meshy-import.ts'
import { MESHY_PACK, meshyPrompt, type PlacedPiece } from './missing-piece.ts'
import { DeferJob } from './job-errors.ts'
import type { Job, MeshyAssetRow, MeshyStore, MeshyTaskRow } from './store.ts'

/** After this, the piece stays a box. Meshy usually needs one to three minutes. */
export const MESHY_DEADLINE_MS = 15 * 60_000
const RETRY_AFTER_ERROR_MS = 20_000
const DAY_MS = 24 * 60 * 60_000
export const MESHY_LICENSE = 'Generado con Meshy por Zene'

export interface MeshyDeps {
  store: MeshyStore
  client: MeshyClient
  /** Daily cap of credits (MESHY_TOPE_CREDITOS_DIA). */
  creditsPerDay: number
  now?: () => number
}

export type SculptStatus = 'requested' | 'ready' | 'skipped' | 'unavailable'
export type SkipReason = 'cap' | 'failed' | 'timeout' | 'error'

/** Payload of a `meshy_asset` job. */
export interface MeshyJobPayload {
  prompt_norm: string
  asset_id: string
  glb_path: string
  name: string
  label: string
  tags: string[]
  color: string
  footprint: Footprint
  requested_at: number
}

/** Timeline event of the Meshy step. The web turns data into a sentence (step 'sculpt'). */
export function sculptEvent(status: SculptStatus, label: string, reason?: SkipReason) {
  const message =
    status === 'skipped'
      ? `Missing piece stays a box (${reason ?? 'error'})`
      : status === 'unavailable'
        ? 'No Meshy credits left today: a missing piece uses the closest catalog asset'
        : `Missing piece ${status}`
  return {
    agent: 'meshy' as const,
    kind: 'plan' as const,
    message,
    data: { step: 'sculpt', status, label, ...(reason ? { reason } : {}) },
  }
}

export const glbPathFor = (assetId: string) => `${assetId}.glb`

export function meshyAssetRow(input: { assetId: string; label: string; tags: string[]; footprint: Footprint; glbPath: string; triCount: number }): MeshyAssetRow {
  return {
    id: input.assetId,
    pack: MESHY_PACK,
    name: input.label,
    tags: [...new Set([MESHY_PACK, ...input.tags])].sort(),
    category: MESHY_PACK,
    footprint_w: input.footprint.w,
    footprint_d: input.footprint.d,
    height_m: input.footprint.height,
    tri_count: input.triCount,
    glb_path: input.glbPath,
    thumb_path: null,
    license: MESHY_LICENSE,
    source_url: null,
    origin: MESHY_PACK,
  }
}

/** True while today's credits leave room for one more piece. A store error counts as no room. */
export async function hasCredits(m: MeshyDeps): Promise<boolean> {
  try {
    const used = await m.store.meshyCreditsSince(new Date((m.now ?? Date.now)() - DAY_MS), MESHY_CREDITS_PER_PIECE)
    return used + MESHY_CREDITS_PER_PIECE <= m.creditsPerDay
  } catch (error) {
    console.warn(`Meshy credits unknown, no piece this time: ${error instanceof Error ? error.message : String(error)}`)
    return false
  }
}

const isLive = (t: MeshyTaskRow | null) => t?.status === 'pending' || t?.status === 'running'

/**
 * Called by create_scene when the planner asked for a piece. Returns the payload of the job to queue,
 * or null when nothing has to wait (the piece already exists, or the cap was reached).
 */
export async function requestPiece(m: MeshyDeps, emit: Emit, piece: PlacedPiece): Promise<MeshyJobPayload | null> {
  const now = (m.now ?? Date.now)()
  const glbPath = glbPathFor(piece.assetId)
  const payload: MeshyJobPayload = {
    prompt_norm: piece.promptNorm,
    asset_id: piece.assetId,
    glb_path: glbPath,
    name: piece.name,
    label: piece.label,
    tags: piece.tags,
    color: piece.color,
    footprint: piece.footprint,
    requested_at: now,
  }
  if (!piece.isNew) {
    // Made for an earlier scene: wait only if that model is still being made.
    if (!isLive(await m.store.getMeshyTask(piece.promptNorm))) return null
    await emit(sculptEvent('requested', piece.label))
    return payload
  }
  const used = await m.store.meshyCreditsSince(new Date(now - DAY_MS), MESHY_CREDITS_PER_PIECE)
  if (used + MESHY_CREDITS_PER_PIECE > m.creditsPerDay) {
    await emit(sculptEvent('skipped', piece.label, 'cap'))
    return null
  }
  // The catalog row first: meshy_tasks.asset_id references it. If the task cannot be reserved the
  // row goes again, because a row without a task would stay a box for every later scene.
  await m.store.saveAsset(meshyAssetRow({ assetId: piece.assetId, label: piece.label, tags: piece.tags, footprint: piece.footprint, glbPath, triCount: 0 }))
  try {
    await m.store.claimMeshyTask(piece.promptNorm, piece.assetId)
  } catch (error) {
    await m.store.deleteAsset(piece.assetId).catch(() => undefined)
    throw error
  }
  await emit(sculptEvent('requested', piece.label))
  return payload
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

export function readPayload(raw: Record<string, unknown>): MeshyJobPayload | null {
  const { prompt_norm, asset_id, glb_path, name, label, tags, color, footprint, requested_at } = raw
  if (typeof prompt_norm !== 'string' || typeof asset_id !== 'string' || typeof glb_path !== 'string') return null
  if (typeof name !== 'string' || typeof label !== 'string' || typeof color !== 'string' || typeof requested_at !== 'number') return null
  if (!isRecord(footprint) || typeof footprint['w'] !== 'number' || typeof footprint['d'] !== 'number' || typeof footprint['height'] !== 'number') return null
  if (!asset_id.startsWith(`${MESHY_PACK}/`)) return null
  const f: Footprint = { w: footprint['w'], d: footprint['d'], height: footprint['height'] }
  const cleanTags = Array.isArray(tags) ? tags.filter((t): t is string => typeof t === 'string') : []
  return { prompt_norm, asset_id, glb_path, name, label, tags: cleanTags, color, footprint: f, requested_at }
}

/** Runs a store write up to three times: losing it after Meshy charged would waste the credits. */
async function withRetries(write: () => Promise<void>): Promise<void> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await write()
    } catch (error) {
      if (attempt >= 3) throw error
    }
  }
}

const errorText = (e: unknown) => (e instanceof Error ? e.message : String(e))

/** One run of a `meshy_asset` job, with what every step needs. */
interface MeshyRun {
  p: MeshyJobPayload
  m: MeshyDeps
  emit: Emit
  sceneId: string
  late: boolean
}

/** The piece is in the catalog: say so and queue the rebuild. Safe to run again. */
async function deliver(r: MeshyRun): Promise<void> {
  await r.emit(sculptEvent('ready', r.p.label))
  await r.m.store.enqueueJob('rebuild', r.sceneId, { reason: 'meshy', asset_id: r.p.asset_id, label: r.p.label })
}

/** Meshy will not deliver: the task is failed, the catalog row goes, and the box stays. */
async function giveUp(r: MeshyRun, task: MeshyTaskRow | null, reason: SkipReason, detail: string, credits: number | null = null) {
  console.warn(`Meshy piece ${r.p.asset_id} stays a box: ${detail.slice(0, 200)}`)
  if (task && isLive(task)) {
    await r.m.store.updateMeshyTask(task.id, { status: 'failed', ...(credits !== null ? { credits } : {}) })
    await r.m.store.deleteAsset(r.p.asset_id)
  }
  await r.emit(sculptEvent('skipped', r.p.label, reason))
}

/**
 * Starts the Meshy task. The row goes to 'running' first, so a crash or a lost answer never makes a
 * second paid task: a 'running' row without a Meshy id is given up, not created again.
 */
async function startTask(r: MeshyRun, task: MeshyTaskRow): Promise<void> {
  await r.m.store.updateMeshyTask(task.id, { status: 'running' })
  let id: string
  try {
    id = await r.m.client.createTask(meshyPrompt(r.p.name))
  } catch (error) {
    if (error instanceof MeshyError && error.status === 429) {
      // Meshy refused it, so nothing was charged: try again later.
      await r.m.store.updateMeshyTask(task.id, { status: 'pending' })
      throw new DeferJob(RETRY_AFTER_ERROR_MS)
    }
    const permanent = error instanceof MeshyError && error.permanent
    return giveUp(r, { ...task, status: 'running' }, permanent ? 'failed' : 'error', errorText(error))
  }
  try {
    await withRetries(() => r.m.store.updateMeshyTask(task.id, { meshy_task_id: id }))
  } catch (error) {
    return giveUp(r, { ...task, status: 'running' }, 'error', `lost the Meshy task id: ${errorText(error)}`)
  }
  throw new DeferJob(r.m.client.pollDelayMs())
}

/** Meshy finished: download, import and save. From here the task is never failed for a store error. */
async function importFinished(r: MeshyRun, task: MeshyTaskRow, glbUrl: string, credits: number | null): Promise<void> {
  const raw = await r.m.client.download(glbUrl)
  let piece: Awaited<ReturnType<typeof importMeshyGlb>>
  try {
    piece = await importMeshyGlb(raw, r.p.footprint, r.p.color)
  } catch (error) {
    // The model itself is unusable: retrying will not fix it. The credits were spent, so they count.
    return giveUp(r, task, 'failed', `import: ${errorText(error)}`, credits ?? MESHY_CREDITS_PER_PIECE)
  }
  await r.m.store.uploadRaw(`${task.id}.glb`, raw)
  await r.m.store.uploadAsset(r.p.glb_path, piece.bytes)
  const row = meshyAssetRow({ assetId: r.p.asset_id, label: r.p.label, tags: r.p.tags, footprint: r.p.footprint, glbPath: r.p.glb_path, triCount: piece.triCount })
  await r.m.store.saveAsset(row)
  await r.m.store.updateMeshyTask(task.id, { status: 'succeeded', credits: credits ?? MESHY_CREDITS_PER_PIECE })
  return deliver(r)
}

/** Checks the remote task once: waits, gives up, or imports the model. */
async function checkTask(r: MeshyRun, task: MeshyTaskRow & { meshy_task_id: string }): Promise<void> {
  let remote: Awaited<ReturnType<MeshyClient['getTask']>>
  try {
    remote = await r.m.client.getTask(task.meshy_task_id)
  } catch (error) {
    if (error instanceof MeshyError && error.permanent) return giveUp(r, task, 'failed', errorText(error))
    throw error
  }
  if (remote.status === 'PENDING' || remote.status === 'IN_PROGRESS') throw new DeferJob(r.m.client.pollDelayMs())
  if (remote.status !== 'SUCCEEDED') return giveUp(r, task, 'failed', remote.error ?? remote.status)
  if (!remote.glbUrl) return giveUp(r, task, 'failed', 'the task has no .glb')
  return importFinished(r, task, remote.glbUrl, remote.credits)
}

/**
 * The `meshy_asset` job. Throws only DeferJob; every other outcome ends the job, so a Meshy problem
 * never fails the scene. Errors that a retry can fix (network, Supabase) wait and try again until
 * the deadline; after Meshy delivered, the task is never marked failed, so it is never paid twice.
 */
export async function runMeshyAsset(job: Job, m: MeshyDeps | undefined, emit: Emit): Promise<void> {
  const p = readPayload(job.payload)
  if (!m || !p || !job.scene_id) {
    await emit(sculptEvent('skipped', p?.label ?? '', 'error'))
    return
  }
  const r: MeshyRun = { p, m, emit, sceneId: job.scene_id, late: (m.now ?? Date.now)() - p.requested_at > MESHY_DEADLINE_MS }
  let task: MeshyTaskRow | null = null
  try {
    task = await m.store.getMeshyTask(p.prompt_norm)
    if (!task) return await giveUp(r, null, 'error', 'no meshy_tasks row')
    if (task.status === 'succeeded') return await deliver(r)
    if (task.status === 'failed') return await giveUp(r, null, 'failed', 'the task failed before')
    if (r.late) return await giveUp(r, task, 'timeout', 'Meshy took too long')
    if (task.status === 'pending') return await startTask(r, task)
    if (!task.meshy_task_id) return await giveUp(r, task, 'error', 'an earlier run was cut while creating the task')
    return await checkTask(r, { ...task, meshy_task_id: task.meshy_task_id })
  } catch (error) {
    if (error instanceof DeferJob) throw error
    if (!r.late) throw new DeferJob(RETRY_AFTER_ERROR_MS)
    console.warn(`Meshy piece ${p.asset_id}: ${errorText(error).slice(0, 200)}`)
    await emit(sculptEvent('skipped', p.label, 'error'))
  }
}
