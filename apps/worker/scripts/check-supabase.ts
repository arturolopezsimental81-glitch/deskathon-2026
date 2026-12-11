// Read-only health check of the hosted Supabase, for the worker. Never prints keys.
// Run from apps/worker:
//   node --env-file=../../.env.local --experimental-strip-types scripts/check-supabase.ts
// It calls claim_job only when no job is queued, so it never takes real work.

import { createClient } from '@supabase/supabase-js'

const url = process.env.SUPABASE_URL?.trim()
const service = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
const anon = process.env.VITE_SUPABASE_ANON_KEY?.trim()
console.log(`SUPABASE_URL: ${url ? 'set' : 'MISSING'} · service role: ${service ? 'set' : 'MISSING'} · anon: ${anon ? 'set' : 'MISSING'}`)
if (!url || !service) process.exit(1)

const opts = { auth: { persistSession: false, autoRefreshToken: false } }
const db = createClient(url, service, opts)
const tables = ['assets', 'scenes', 'scene_messages', 'scene_versions', 'jobs', 'job_events', 'meshy_tasks', 'llm_calls']

console.log('\nService role (what the worker uses):')
for (const t of tables) {
  const { count, error } = await db.from(t).select('*', { count: 'exact', head: true })
  console.log(`  ${t.padEnd(15)} ${error ? `ERROR ${error.message}` : `ok, ${count} row(s)`}`)
}

const { count: queued } = await db.from('jobs').select('*', { count: 'exact', head: true }).eq('status', 'queued')
if (queued === 0) {
  const { data, error } = await db.rpc('claim_job', { p_worker: 'health-check' })
  console.log(`  claim_job       ${error ? `ERROR ${error.message}` : `ok, returned ${(data as unknown[]).length} job(s)`}`)
} else {
  console.log(`  claim_job       skipped: ${queued} job(s) queued, not taking real work`)
}

for (const bucket of ['assets', 'scenes', 'meshy-raw']) {
  const { error } = await db.storage.from(bucket).list('', { limit: 1 })
  console.log(`  bucket ${bucket.padEnd(9)} ${error ? `ERROR ${error.message}` : 'ok'}`)
}

if (anon) {
  const pub = createClient(url, anon, opts)
  console.log('\nAnon key (what the browser uses): should read scenes, job_events, assets and nothing else')
  for (const t of tables) {
    const { error } = await pub.from(t).select('*', { head: true })
    console.log(`  ${t.padEnd(15)} ${error ? `denied (${error.code ?? error.message})` : 'can read'}`)
  }
}
