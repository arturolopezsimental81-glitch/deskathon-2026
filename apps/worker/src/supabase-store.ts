// WorkerStore over Supabase with the service role key (it bypasses RLS; it never leaves the VPS).

import { NodeIO } from '@gltf-transform/core'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { SceneDoc } from '@zene/scene-core'
import type { CatalogEntry } from './catalog.ts'
import type { LlmCall } from './model-client.ts'
import { callCost } from './pricing.ts'
import type { Job, SceneRow, WorkerStore } from './store.ts'

const SCENES_BUCKET = 'scenes'

/** versionPaths gives `scenes/{id}/v{n}/...`; the first part is the bucket, not a folder inside it. */
export function objectKey(path: string): string {
  return path.startsWith(`${SCENES_BUCKET}/`) ? path.slice(SCENES_BUCKET.length + 1) : path
}

function check<T>(res: { data: T; error: { message: string } | null }, what: string): T {
  if (res.error) throw new Error(`${what}: ${res.error.message}`)
  return res.data
}

export function supabaseStore(url: string, serviceRoleKey: string): WorkerStore {
  const db: SupabaseClient = createClient(url, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } })
  const io = new NodeIO()
  const glbPaths = new Map<string, string>()

  return {
    async claimJob(workerId) {
      const rows = check(await db.rpc('claim_job', { p_worker: workerId }), 'claim_job') as Job[] | null
      return rows?.[0] ?? null
    },
    async finishJob(jobId) {
      check(await db.from('jobs').update({ status: 'done', error: null, locked_by: null }).eq('id', jobId), 'finish job')
    },
    async retryJob(jobId, error, runAfter) {
      check(
        await db
          .from('jobs')
          .update({ status: 'queued', error, run_after: runAfter.toISOString(), locked_by: null, locked_at: null })
          .eq('id', jobId),
        'retry job',
      )
    },
    async failJob(jobId, error) {
      check(await db.from('jobs').update({ status: 'failed', error, locked_by: null }).eq('id', jobId), 'fail job')
    },

    async getScene(sceneId) {
      const row = check(
        await db.from('scenes').select('id, prompt, doc, version, cost_usd').eq('id', sceneId).single(),
        'get scene',
      ) as { id: string; prompt: string; doc: SceneDoc | null; version: number; cost_usd: number | string }
      return { ...row, cost_usd: Number(row.cost_usd) } satisfies SceneRow
    },
    async setSceneStatus(sceneId, status) {
      check(await db.from('scenes').update({ status }).eq('id', sceneId), 'scene status')
    },
    async publishVersion({ sceneId, doc, urls, costUsd, messageId }) {
      const files = { web_glb: urls.web, ar_glb: urls.ar, export_glb: urls.export }
      check(
        await db
          .from('scene_versions')
          .upsert({ scene_id: sceneId, version: doc.version, doc, message_id: messageId, ...files }),
        'scene version',
      )
      check(
        await db
          .from('scenes')
          .update({ status: 'ready', doc, version: doc.version, title: doc.title, cost_usd: costUsd, ...files })
          .eq('id', sceneId),
        'publish scene',
      )
    },
    async addMessage(sceneId, role, text, version) {
      const row = check(
        await db.from('scene_messages').insert({ scene_id: sceneId, role, text, version }).select('id').single(),
        'add message',
      ) as { id: string }
      return row.id
    },

    async addEvents(jobId, sceneId, events) {
      if (events.length === 0) return
      const rows = events.map((e) => ({ job_id: jobId, scene_id: sceneId, ...e }))
      check(await db.from('job_events').insert(rows), 'add events')
    },
    async addLlmCalls(sceneId, calls: LlmCall[]) {
      if (calls.length === 0) return
      const rows = calls.map((c) => ({
        scene_id: sceneId,
        model: c.model,
        input_tokens: c.inputTokens,
        output_tokens: c.outputTokens,
        cache_read_tokens: c.cacheReadTokens,
        cache_write_tokens: c.cacheWriteTokens,
        cost_usd: Number(callCost(c).toFixed(6)),
      }))
      check(await db.from('llm_calls').insert(rows), 'add llm calls')
    },

    async loadCatalog() {
      const rows = check(
        await db.from('assets').select('id, tags, footprint_w, footprint_d, height_m, glb_path'),
        'load catalog',
      ) as { id: string; tags: string[]; footprint_w: number; footprint_d: number; height_m: number | string; glb_path: string }[]
      for (const r of rows) glbPaths.set(r.id, r.glb_path)
      return rows.map(
        (r): CatalogEntry => ({ id: r.id, tags: r.tags, footprint: { w: r.footprint_w, d: r.footprint_d, height: Number(r.height_m) } }),
      )
    },
    async uploadScene(path, bytes) {
      const key = objectKey(path)
      // upsert only replaces a half-uploaded file of this same version from a failed attempt.
      check(
        await db.storage.from(SCENES_BUCKET).upload(key, bytes, { contentType: 'model/gltf-binary', upsert: true }),
        `upload ${path}`,
      )
      return db.storage.from(SCENES_BUCKET).getPublicUrl(key).data.publicUrl
    },
    assets: {
      async load(assetId) {
        const path = glbPaths.get(assetId)
        if (!path) return null
        const blob = check(await db.storage.from('assets').download(path), `download ${path}`)
        if (!blob) return null
        return io.readBinary(new Uint8Array(await blob.arrayBuffer()))
      },
    },
  }
}
