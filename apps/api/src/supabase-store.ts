// ApiStore on the hosted Supabase project, with the service role (never sent to the browser).
import { createClient } from '@supabase/supabase-js'
import type { ApiStore, PublicScene, SceneEvent, SceneVersion } from './store.ts'

const PUBLIC_SCENE_COLUMNS = 'id, slug, prompt, title, status, version, web_glb, ar_glb, export_glb, screenshot, created_at, doc'
const MAX_EVENTS = 200
const MAX_VERSIONS = 50
const SCENES_BUCKET = 'scenes'

interface Result<T> {
  data: T | null
  error: { message: string } | null
}

function check<T>(result: Result<T>, what: string): T {
  if (result.error) throw new Error(`${what}: ${result.error.message}`)
  return result.data as T
}

export function supabaseStore(url: string, serviceRoleKey: string): ApiStore {
  const db = createClient(url, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } })

  return {
    async createScene({ prompt, slug, keyHash }) {
      const scene = check(await db.from('scenes').insert({ prompt, slug, status: 'queued' }).select('id').single(), 'insert scene') as { id: string }
      try {
        check(await db.from('scene_edit_keys').insert({ scene_id: scene.id, key_hash: keyHash }), 'insert edit key')
        check(await db.from('jobs').insert({ scene_id: scene.id, kind: 'create_scene' }), 'insert job')
      } catch (error) {
        // Keep the database consistent: a scene without its key or job is useless.
        await db.from('scenes').delete().eq('id', scene.id)
        throw error
      }
      return scene.id
    },
    async getSceneBySlug(slug) {
      return check(await db.from('scenes').select(PUBLIC_SCENE_COLUMNS).eq('slug', slug).maybeSingle(), 'scene by slug') as PublicScene | null
    },
    async getSceneById(id) {
      return check(await db.from('scenes').select(PUBLIC_SCENE_COLUMNS).eq('id', id).maybeSingle(), 'scene by id') as PublicScene | null
    },
    async getKeyHash(sceneId) {
      const row = check(await db.from('scene_edit_keys').select('key_hash').eq('scene_id', sceneId).maybeSingle(), 'edit key') as {
        key_hash: string
      } | null
      return row?.key_hash ?? null
    },
    async hasActiveJob(sceneId) {
      const rows = check(
        await db.from('jobs').select('id').eq('scene_id', sceneId).in('status', ['queued', 'running']).limit(1),
        'active job',
      ) as { id: string }[]
      return rows.length > 0
    },
    async queueEdit({ sceneId, text, version }) {
      const message = check(
        await db.from('scene_messages').insert({ scene_id: sceneId, role: 'user', text, version }).select('id').single(),
        'insert message',
      ) as { id: string }
      check(
        await db.from('jobs').insert({ scene_id: sceneId, kind: 'edit_scene', payload: { message: text, message_id: message.id } }),
        'insert edit job',
      )
      return message.id
    },
    async listEvents(sceneId) {
      return check(
        await db.from('job_events').select('id, ts, agent, kind, message, data').eq('scene_id', sceneId).order('id').limit(MAX_EVENTS),
        'events',
      ) as SceneEvent[]
    },
    async listVersions(sceneId) {
      return check(
        await db
          .from('scene_versions')
          .select('version, web_glb, ar_glb, export_glb, screenshot, created_at')
          .eq('scene_id', sceneId)
          .order('version', { ascending: false })
          .limit(MAX_VERSIONS),
        'versions',
      ) as SceneVersion[]
    },
    async saveScreenshot({ sceneId, version, bytes, contentType, ext }) {
      // Same folder as the worker's .glb files of this version: scenes/{id}/v{n}/.
      const path = `${sceneId}/v${version}/shot.${ext}`
      check(await db.storage.from(SCENES_BUCKET).upload(path, bytes, { contentType, upsert: true }), `upload ${path}`)
      const url = db.storage.from(SCENES_BUCKET).getPublicUrl(path).data.publicUrl
      check(await db.from('scene_versions').update({ screenshot: url }).eq('scene_id', sceneId).eq('version', version), 'version screenshot')
      // Only while it is still the current version: a newer one must not get an old picture.
      check(await db.from('scenes').update({ screenshot: url }).eq('id', sceneId).eq('version', version), 'scene screenshot')
      return url
    },
  }
}
