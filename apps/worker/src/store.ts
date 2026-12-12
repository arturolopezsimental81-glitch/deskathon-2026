// What the job loop needs from the database and the storage. supabase-store.ts implements it
// with the service role; the tests use an in-memory copy.

import type { AssetSource } from '@zene/scene-assembler'
import type { SceneDoc } from '@zene/scene-core'
import type { CatalogEntry } from './catalog.ts'
import type { AgentEvent } from './events.ts'
import type { LlmCall } from './model-client.ts'

export type JobKind = 'create_scene' | 'edit_scene' | 'meshy_asset' | 'rebuild'

export interface Job {
  id: string
  scene_id: string | null
  kind: JobKind
  /** Attempts so far, this one included (claim_job adds one). */
  attempt: number
  payload: Record<string, unknown>
}

export interface SceneRow {
  id: string
  prompt: string
  doc: SceneDoc | null
  version: number
  cost_usd: number
}

/** Timeline row: the agents' events plus 'error' for a failed scene (RNF-WRK-02). */
export type TimelineEvent = Omit<AgentEvent, 'kind'> & { kind: AgentEvent['kind'] | 'error' }

export interface GlbUrls {
  web: string
  ar: string
  export: string
}

export interface WorkerStore {
  claimJob(workerId: string): Promise<Job | null>
  finishJob(jobId: string): Promise<void>
  /** Puts the job back in the queue to run again after `runAfter`. */
  retryJob(jobId: string, error: string, runAfter: Date): Promise<void>
  failJob(jobId: string, error: string): Promise<void>
  /** Puts a job that is waiting on something (Meshy) back in the queue without counting the attempt. */
  deferJob?(jobId: string, runAfter: Date, attempt: number): Promise<void>

  getScene(sceneId: string): Promise<SceneRow>
  setSceneStatus(sceneId: string, status: 'running' | 'ready' | 'failed'): Promise<void>
  /** Saves a new version: scene_versions row, then the scene points to it and is ready. */
  publishVersion(input: { sceneId: string; doc: SceneDoc; urls: GlbUrls; costUsd: number; messageId: string | null }): Promise<void>
  addMessage(sceneId: string, role: 'user' | 'agent', text: string, version: number | null): Promise<string>

  addEvents(jobId: string, sceneId: string, events: TimelineEvent[]): Promise<void>
  addLlmCalls(sceneId: string, calls: LlmCall[]): Promise<void>

  loadCatalog(): Promise<CatalogEntry[]>
  /** Uploads a file to the public `scenes` bucket and returns its public URL. Never overwrites. */
  uploadScene(path: string, bytes: Uint8Array): Promise<string>
  assets: AssetSource
}

/** A row of `meshy_tasks`: one Meshy model per normalized name. */
export interface MeshyTaskRow {
  id: string
  meshy_task_id: string | null
  prompt_norm: string
  status: 'pending' | 'running' | 'succeeded' | 'failed'
  asset_id: string | null
  credits: number | null
}

/** A catalog row made by Meshy (`origin = 'meshy'`). */
export interface MeshyAssetRow {
  id: string
  pack: 'meshy'
  name: string
  tags: string[]
  category: 'meshy'
  footprint_w: number
  footprint_d: number
  height_m: number
  tri_count: number
  glb_path: string
  thumb_path: null
  license: string
  source_url: null
  origin: 'meshy'
}

/** What the Meshy step needs besides WorkerStore. Only the Supabase store implements it. */
export interface MeshyStore {
  enqueueJob(kind: JobKind, sceneId: string, payload: Record<string, unknown>): Promise<void>
  getMeshyTask(promptNorm: string): Promise<MeshyTaskRow | null>
  /** Returns the task for this name, creating it, or setting a failed one back to pending. */
  claimMeshyTask(promptNorm: string, assetId: string): Promise<MeshyTaskRow>
  updateMeshyTask(id: string, patch: Partial<Pick<MeshyTaskRow, 'meshy_task_id' | 'status' | 'credits'>>): Promise<void>
  /** Credits spent or reserved since `since`. A failed task counts only the credits it spent (Meshy refunds its own failures). */
  meshyCreditsSince(since: Date, perPiece: number): Promise<number>
  saveAsset(row: MeshyAssetRow): Promise<void>
  deleteAsset(id: string): Promise<void>
  /** Uploads to the public `assets` bucket, replacing the file. */
  uploadAsset(path: string, bytes: Uint8Array): Promise<void>
  /** Keeps Meshy's original file in the private `meshy-raw` bucket (Meshy deletes it after 3 days). */
  uploadRaw(path: string, bytes: Uint8Array): Promise<void>
}
