// In-memory ApiStore for tests. Mirrors the rows the API writes, not the worker.
import { randomUUID } from 'node:crypto'
import type { ApiStore, PublicScene, SceneEvent, SceneVersion } from './store.ts'

export interface MemoryJob {
  id: string
  scene_id: string
  kind: 'create_scene' | 'edit_scene'
  status: 'queued' | 'running' | 'done' | 'failed'
  payload: Record<string, unknown>
}

export interface MemoryStore extends ApiStore {
  scenes: PublicScene[]
  jobs: MemoryJob[]
  messages: { id: string; scene_id: string; role: 'user'; text: string; version: number }[]
  events: (SceneEvent & { scene_id: string })[]
  versions: (SceneVersion & { scene_id: string })[]
  keys: Map<string, string>
  files: Map<string, { bytes: Uint8Array; contentType: string }>
}

export function memoryStore(): MemoryStore {
  const s: MemoryStore = {
    scenes: [],
    jobs: [],
    messages: [],
    events: [],
    versions: [],
    keys: new Map(),
    files: new Map(),
    async createScene({ prompt, slug, keyHash }) {
      const id = randomUUID()
      s.scenes.push({
        id,
        slug,
        prompt,
        title: null,
        status: 'queued',
        version: 0,
        web_glb: null,
        ar_glb: null,
        export_glb: null,
        screenshot: null,
        created_at: new Date().toISOString(),
        doc: null,
      })
      s.keys.set(id, keyHash)
      s.jobs.push({ id: randomUUID(), scene_id: id, kind: 'create_scene', status: 'queued', payload: {} })
      return id
    },
    async getSceneBySlug(slug) {
      return s.scenes.find((x) => x.slug === slug) ?? null
    },
    async getSceneById(id) {
      return s.scenes.find((x) => x.id === id) ?? null
    },
    async getKeyHash(sceneId) {
      return s.keys.get(sceneId) ?? null
    },
    async hasActiveJob(sceneId) {
      return s.jobs.some((j) => j.scene_id === sceneId && (j.status === 'queued' || j.status === 'running'))
    },
    async queueEdit({ sceneId, text, version }) {
      const messageId = randomUUID()
      s.messages.push({ id: messageId, scene_id: sceneId, role: 'user', text, version })
      s.jobs.push({ id: randomUUID(), scene_id: sceneId, kind: 'edit_scene', status: 'queued', payload: { message: text, message_id: messageId } })
      return messageId
    },
    async listEvents(sceneId) {
      return s.events.filter((e) => e.scene_id === sceneId).map(({ scene_id: _s, ...e }) => e)
    },
    async listVersions(sceneId) {
      return s.versions.filter((v) => v.scene_id === sceneId).map(({ scene_id: _s, ...v }) => v)
    },
    async saveScreenshot({ sceneId, version, bytes, contentType, ext }) {
      const path = `${sceneId}/v${version}/shot.${ext}`
      s.files.set(path, { bytes, contentType })
      const url = `memory://scenes/${path}`
      for (const v of s.versions) if (v.scene_id === sceneId && v.version === version) v.screenshot = url
      for (const x of s.scenes) if (x.id === sceneId && x.version === version) x.screenshot = url
      return url
    },
  }
  return s
}
