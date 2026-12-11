// Access-denied test for the hosted Supabase project, through the same public REST API a
// browser uses with the anon key. It is skipped when the URL or the anon key are missing, so
// `pnpm revisar` still passes offline. Run it with:
//   SUPABASE_URL=... VITE_SUPABASE_ANON_KEY=... pnpm --filter @zene/api test supabase-rls
import { describe, expect, it } from 'vitest'

const url = (process.env.SUPABASE_URL ?? process.env.VITE_SUPABASE_URL ?? '').replace(/\/$/, '')
const anonKey = process.env.SUPABASE_ANON_KEY ?? process.env.VITE_SUPABASE_ANON_KEY ?? ''

const PUBLIC_TABLES = ['assets', 'scenes', 'job_events'] as const
const PRIVATE_TABLES = ['scene_messages', 'scene_versions', 'jobs', 'meshy_tasks', 'llm_calls'] as const
const ALL_TABLES = [...PUBLIC_TABLES, ...PRIVATE_TABLES]
type Table = (typeof ALL_TABLES)[number]
const BUCKETS = ['assets', 'scenes', 'meshy-raw'] as const
const PERMISSION_DENIED = '42501'
const PROBE = 'rls-test'
// The first requests to a cold project can take several seconds.
const NETWORK_TIMEOUT_MS = 20_000

// A text column of each table: updates and deletes filter on it, so they reach the database.
const TEXT_COLUMN: Record<Table, string> = {
  assets: 'id',
  scenes: 'slug',
  job_events: 'message',
  scene_messages: 'text',
  scene_versions: 'web_glb',
  jobs: 'error',
  meshy_tasks: 'prompt_norm',
  llm_calls: 'model',
}

// Publishable keys (sb_publishable_...) go only in apikey; the legacy anon JWT also needs
// Authorization, which Storage requires.
const authHeaders: Record<string, string> = anonKey.startsWith('eyJ')
  ? { apikey: anonKey, Authorization: `Bearer ${anonKey}` }
  : { apikey: anonKey }

function rest(path: string, init: RequestInit = {}): Promise<Response> {
  return fetch(`${url}/rest/v1/${path}`, {
    ...init,
    headers: { ...authHeaders, 'Content-Type': 'application/json', ...init.headers },
  })
}

function probeFilter(table: Table): string {
  return `${table}?${TEXT_COLUMN[table]}=eq.${PROBE}`
}

async function expectPermissionDenied(res: Response): Promise<void> {
  const body = (await res.json()) as { code?: string }
  expect([401, 403]).toContain(res.status)
  expect(body.code).toBe(PERMISSION_DENIED)
}

describe.skipIf(!url || !anonKey)('Supabase RLS with the anon key', { timeout: NETWORK_TIMEOUT_MS }, () => {
  it.each(PUBLIC_TABLES)('RNF-DAT-01 anon reads %s', async (table) => {
    const res = await rest(`${table}?select=*&limit=1`)
    expect(res.status).toBe(200)
  })

  it.each(PRIVATE_TABLES)('RNF-DAT-01 anon cannot read %s', async (table) => {
    await expectPermissionDenied(await rest(`${table}?select=*&limit=1`))
  })

  it.each(ALL_TABLES)('RNF-DAT-01 anon cannot insert into %s', async (table) => {
    await expectPermissionDenied(await rest(table, { method: 'POST', body: '{}' }))
  })

  it.each(ALL_TABLES)('RNF-DAT-01 anon cannot update %s', async (table) => {
    const body = JSON.stringify({ [TEXT_COLUMN[table]]: PROBE })
    await expectPermissionDenied(await rest(probeFilter(table), { method: 'PATCH', body }))
  })

  it.each(ALL_TABLES)('RNF-DAT-01 anon cannot delete from %s', async (table) => {
    await expectPermissionDenied(await rest(probeFilter(table), { method: 'DELETE' }))
  })

  // A missing bucket would also refuse the upload, so the test checks the RLS denial code.
  it.each(BUCKETS)('RF-DAT-02 anon cannot upload to the %s bucket', async (bucket) => {
    const res = await fetch(`${url}/storage/v1/object/${bucket}/rls-test/denied.txt`, {
      method: 'POST',
      headers: { ...authHeaders, 'Content-Type': 'text/plain' },
      body: 'denied',
    })
    const body = (await res.json()) as { code?: string }
    expect(res.ok).toBe(false)
    expect(body.code).toBe('AccessDenied')
  })

  // A public bucket answers NoSuchKey for a missing file; a private one hides itself.
  it.each([
    ['assets', 'NoSuchKey'],
    ['scenes', 'NoSuchKey'],
    ['meshy-raw', 'NoSuchBucket'],
  ])('RF-DAT-02 the public URL of the %s bucket answers %s', async (bucket, code) => {
    const res = await fetch(`${url}/storage/v1/object/public/${bucket}/rls-test/missing.glb`)
    const body = (await res.json()) as { code?: string }
    expect(body.code).toBe(code)
  })
})
