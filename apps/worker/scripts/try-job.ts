// End-to-end run against the real Supabase and Anthropic (costs about 2 cents):
// inserts a scene and its create_scene job, runs the worker once, then checks what it left:
// scene row, version, messages, timeline, model calls, and that the three .glb answer publicly.
// Run from apps/worker:
//   node --env-file=../../.env.local --experimental-strip-types scripts/try-job.ts "un templo maya con su plaza y un altar"

import Anthropic from '@anthropic-ai/sdk'
import { createClient } from '@supabase/supabase-js'
import { randomBytes } from 'node:crypto'
import { processNext } from '../src/loop.ts'
import { anthropicClient } from '../src/model-client.ts'
import { runJob } from '../src/run-job.ts'
import { supabaseStore } from '../src/supabase-store.ts'

const url = process.env.SUPABASE_URL as string
const key = process.env.SUPABASE_SERVICE_ROLE_KEY as string
const prompt = process.argv[2] ?? 'un templo maya con su plaza y un altar'
const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })

const slug = `test-${randomBytes(4).toString('hex')}`
const scene = await db.from('scenes').insert({ slug, prompt }).select('id').single()
if (scene.error) throw new Error(scene.error.message)
const sceneId = scene.data.id as string
const job = await db.from('jobs').insert({ scene_id: sceneId, kind: 'create_scene' }).select('id').single()
if (job.error) throw new Error(job.error.message)
console.log(`Scene ${sceneId} (slug ${slug}), job ${job.data.id}`)

const store = supabaseStore(url, key)
const client = anthropicClient(new Anthropic())
const started = Date.now()
const worked = await processNext(store, 'try-job', (j) => runJob(j, { store, client }))
console.log(`Worker ran a job: ${worked}, ${((Date.now() - started) / 1000).toFixed(1)} s`)

const row = (await db.from('scenes').select('status, title, version, cost_usd, web_glb, ar_glb, export_glb').eq('id', sceneId).single()).data
const jobRow = (await db.from('jobs').select('status, attempt, error').eq('id', job.data.id).single()).data
const versions = (await db.from('scene_versions').select('version').eq('scene_id', sceneId)).data
const messages = (await db.from('scene_messages').select('role, text').eq('scene_id', sceneId).order('created_at')).data
const events = (await db.from('job_events').select('agent, kind, message').eq('scene_id', sceneId).order('id')).data
const calls = (await db.from('llm_calls').select('model, cost_usd').eq('scene_id', sceneId)).data

console.log('\nJob:', jobRow)
console.log('Scene:', { status: row?.status, title: row?.title, version: row?.version, cost_usd: row?.cost_usd })
console.log('Versions:', versions?.map((v) => v.version))
console.log('Messages:', messages?.map((m) => `${m.role}: ${m.text}`))
console.log('Timeline:', events?.map((e) => `${e.agent}:${e.kind} ${e.message}`))
console.log('LLM calls:', calls?.map((c) => `${c.model} ${c.cost_usd}`))
for (const k of ['web_glb', 'ar_glb', 'export_glb'] as const) {
  const link = row?.[k] as string | null
  if (!link) {
    console.log(`${k}: MISSING`)
    continue
  }
  const res = await fetch(link)
  const bytes = new Uint8Array(await res.arrayBuffer())
  console.log(`${k}: HTTP ${res.status}, ${bytes.length} bytes, magic ${new TextDecoder().decode(bytes.slice(0, 4))} · ${link}`)
}
