// Live timeline check against the real Supabase and Anthropic (RF-AG-05): runs one create_scene job
// with this checkout's code and polls `job_events` every 500 ms while it runs, to show that each event
// lands when it happens and not when the job ends. The job is inserted already 'running', so the
// deployed worker does not take it. Run from apps/worker:
//   node --env-file=../../.env.local --experimental-strip-types scripts/try-live.ts "un templo maya con su plaza y un altar"

import Anthropic from '@anthropic-ai/sdk'
import { createClient } from '@supabase/supabase-js'
import { randomBytes } from 'node:crypto'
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
const inserted = await db
  .from('jobs')
  .insert({ scene_id: sceneId, kind: 'create_scene', status: 'running', attempt: 1, locked_by: 'try-live', locked_at: new Date().toISOString() })
  .select('id')
  .single()
if (inserted.error) throw new Error(inserted.error.message)
const jobId = inserted.data.id as string
console.log(`Scene ${sceneId} (slug ${slug}), job ${jobId}\n`)

const started = Date.now()
const secs = () => ((Date.now() - started) / 1000).toFixed(1).padStart(5)
const seen = new Map<number, string>()
let polling = true
const poll = (async () => {
  while (polling) {
    const { data } = await db.from('job_events').select('id, agent, kind, message, data').eq('scene_id', sceneId).order('id')
    for (const e of data ?? []) {
      if (seen.has(e.id)) continue
      const step = (e.data as { step?: string }).step
      seen.set(e.id, secs())
      console.log(`${secs()} s  ${e.agent}:${e.kind}${step ? `/${step}` : ''}  ${e.message}`)
    }
    await new Promise((r) => setTimeout(r, 500))
  }
})()

const store = supabaseStore(url, key)
const client = anthropicClient(new Anthropic())
await runJob({ id: jobId, scene_id: sceneId, kind: 'create_scene', attempt: 1, payload: {} }, { store, client })
await store.finishJob(jobId)
const ended = secs()
await new Promise((r) => setTimeout(r, 1200))
polling = false
await poll

const row = (await db.from('scenes').select('status, title, version, cost_usd').eq('id', sceneId).single()).data
const calls = (await db.from('llm_calls').select('model, cost_usd').eq('scene_id', sceneId)).data
const firsts = [...seen.values()].map(Number)
console.log(`\nJob ended at ${ended} s. Events seen before the end: ${firsts.filter((t) => t < Number(ended)).length} of ${firsts.length}`)
console.log('Scene:', row)
console.log('LLM calls:', calls?.map((c) => `${c.model} ${c.cost_usd}`))
