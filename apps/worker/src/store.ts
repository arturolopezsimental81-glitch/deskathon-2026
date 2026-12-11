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

  getScene(sceneId: string): Promise<SceneRow>
  setSceneStatus(sceneId: string, status: 'running' | 'failed'): Promise<void>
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
