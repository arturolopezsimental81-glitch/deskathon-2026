// What the API needs from the database. The Supabase version runs in production; the in-memory version
// backs the tests. The worker owns everything after a job is queued (contract in vault/decisiones.md).

import type { SceneDoc } from '@zene/scene-core'

export interface PublicScene {
  id: string
  slug: string
  prompt: string
  title: string | null
  status: 'queued' | 'running' | 'ready' | 'failed'
  version: number
  web_glb: string | null
  ar_glb: string | null
  export_glb: string | null
  screenshot: string | null
  created_at: string
  /**
   * The published SceneDoc, null until the first version is ready. The CLI hands it to the Deska
   * panel, which has no network and draws it with its bundled assets (RF-05). Public, like the .glb.
   */
  doc: SceneDoc | null
}

export interface SceneEvent {
  id: number
  ts: string
  agent: string
  kind: string
  message: string
  /** Numbers and step of the event (data.step, counts, issue types). Public, like the row in Realtime. */
  data: Record<string, unknown> | null
}

export interface SceneVersion {
  version: number
  web_glb: string | null
  ar_glb: string | null
  export_glb: string | null
  screenshot: string | null
  created_at: string
}

export interface ApiStore {
  /** Inserts the scene (queued), its edit key hash and a create_scene job. Returns the scene id. */
  createScene(input: { prompt: string; slug: string; keyHash: string }): Promise<string>
  getSceneBySlug(slug: string): Promise<PublicScene | null>
  getSceneById(id: string): Promise<PublicScene | null>
  getKeyHash(sceneId: string): Promise<string | null>
  /** True while a job for the scene is queued or running. */
  hasActiveJob(sceneId: string): Promise<boolean>
  /** Saves the user's message and queues an edit_scene job with { message, message_id }. */
  queueEdit(input: { sceneId: string; text: string; version: number }): Promise<string>
  listEvents(sceneId: string): Promise<SceneEvent[]>
  listVersions(sceneId: string): Promise<SceneVersion[]>
  /**
   * Stores the capture of one version in the scenes bucket and points `scenes.screenshot` and
   * `scene_versions.screenshot` of that version to it. Returns its public URL.
   */
  saveScreenshot(input: { sceneId: string; version: number; bytes: Uint8Array; contentType: string; ext: string }): Promise<string>
}
