import { describe, expect, it } from 'vitest'
import { createApp } from './app.ts'
import { readConfig } from './config.ts'
import { hashKey } from './keys.ts'
import { memoryStore, type MemoryStore } from './memory-store.ts'

const config = readConfig({ CORS_ORIGINS: 'https://zene.pluver.com', RATE_LIMIT_PER_MINUTE: '3' }, 'abc12345')
const roomy = readConfig({ CORS_ORIGINS: 'https://zene.pluver.com', RATE_LIMIT_PER_MINUTE: '100' }, 'abc12345')
const PROMPT = 'Un templo maya con su plaza, un altar al centro y una estela junto a la escalera'
// The smallest valid PNG: 1x1, one transparent pixel.
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=='

async function created(store: MemoryStore) {
  const app = await createApp(roomy, store)
  const r = await app.inject({ method: 'POST', url: '/scenes', payload: { prompt: PROMPT } })
  const body = r.json() as { id: string; slug: string; url: string; edit_url: string }
  const key = new URL(body.edit_url).searchParams.get('key') ?? ''
  return { app, r, body, key }
}

function markReady(store: MemoryStore, id: string) {
  const scene = store.scenes.find((s) => s.id === id)
  if (scene) Object.assign(scene, { status: 'ready', version: 1 })
  for (const job of store.jobs) if (job.scene_id === id) job.status = 'done'
}

describe('Zene API', () => {
  it('RF-INF-01 GET /api/health returns the build id and whether the database is on', async () => {
    const off = await (await createApp(config, null)).inject({ method: 'GET', url: '/api/health' })
    const on = await (await createApp(config, memoryStore())).inject({ method: 'GET', url: '/api/health' })
    expect(off.json()).toMatchObject({ ok: true, service: 'api', build_id: 'abc12345', supabase: false })
    expect(on.json()).toMatchObject({ supabase: true })
  })

  it('RF-INF-01 keeps the old /api/salud path', async () => {
    const r = await (await createApp(config, null)).inject({ method: 'GET', url: '/api/salud' })
    expect(r.json()).toMatchObject({ build_id: 'abc12345' })
  })

  it('RF-API-01 POST /scenes queues the scene and returns the share and edit links', async () => {
    const store = memoryStore()
    const { r, body, key } = await created(store)
    expect(r.statusCode).toBe(201)
    expect(body.url).toBe(`https://zene.pluver.com/s/${body.slug}`)
    expect(body.edit_url).toMatch(new RegExp(`^https://zene.pluver.com/c/${body.id}\\?key=`))
    expect(store.scenes[0]).toMatchObject({ id: body.id, prompt: PROMPT, status: 'queued' })
    expect(store.jobs).toEqual([expect.objectContaining({ scene_id: body.id, kind: 'create_scene', status: 'queued' })])
    expect(store.keys.get(body.id)).toBe(hashKey(key))
    expect(store.keys.get(body.id)).not.toBe(key)
  })

  it('RF-API-01 POST /scenes rejects an empty or too long prompt', async () => {
    const app = await createApp(roomy, memoryStore())
    expect((await app.inject({ method: 'POST', url: '/scenes', payload: { prompt: '' } })).statusCode).toBe(400)
    expect((await app.inject({ method: 'POST', url: '/scenes', payload: { prompt: 'a'.repeat(501) } })).statusCode).toBe(400)
    expect((await app.inject({ method: 'POST', url: '/scenes', payload: { prompt: '     ' } })).statusCode).toBe(400)
  })

  it('RF-API-01 says it is unavailable when the database is off', async () => {
    const r = await (await createApp(config, null)).inject({ method: 'POST', url: '/scenes', payload: { prompt: PROMPT } })
    expect(r.statusCode).toBe(503)
    expect(r.json()).toMatchObject({ error: 'unavailable' })
  })

  it('RF-API-02 GET /scenes/:slug returns the public scene without the edit key', async () => {
    const store = memoryStore()
    const { app, body, key } = await created(store)
    const r = await app.inject({ method: 'GET', url: `/scenes/${body.slug}` })
    expect(r.statusCode).toBe(200)
    expect(r.json()).toMatchObject({ ok: true, scene: { id: body.id, slug: body.slug, status: 'queued' } })
    expect(r.body).not.toContain(key)
    expect(r.body).not.toContain(hashKey(key))
    expect((await app.inject({ method: 'GET', url: '/scenes/nonexistent' })).statusCode).toBe(404)
  })

  it('RF-05 RF-API-02 the public scene carries its SceneDoc once ready, so the CLI can feed the Deska panel', async () => {
    const store = memoryStore()
    const { app, body } = await created(store)
    const queued = await app.inject({ method: 'GET', url: `/scenes/${body.id}/public` })
    expect(queued.json()).toMatchObject({ scene: { status: 'queued', doc: null } })
    const doc = {
      version: 1,
      title: 'Templo maya',
      prompt: PROMPT,
      grid: { w: 8, d: 8 },
      entrance: { x: 4, z: 0, side: 's' as const },
      walls: [],
      objects: [{ asset: 'kenney/altar_01', x: 3, y: 0, z: 3, rot: 0 as const, scale: 1 }],
    }
    markReady(store, body.id)
    Object.assign(store.scenes[0] ?? {}, { doc })
    const bySlug = await app.inject({ method: 'GET', url: `/scenes/${body.slug}` })
    const byId = await app.inject({ method: 'GET', url: `/scenes/${body.id}/public` })
    expect(bySlug.json()).toMatchObject({ scene: { status: 'ready', doc } })
    expect(byId.json()).toMatchObject({ scene: { status: 'ready', doc } })
  })

  it('RF-API-02 GET /scenes/:id/events lists the timeline and rejects bad ids', async () => {
    const store = memoryStore()
    const { app, body } = await created(store)
    store.events.push({ id: 1, scene_id: body.id, ts: '2026-12-10T20:41:00Z', agent: 'planner', kind: 'plan', message: 'Planeé el templo.', data: {} })
    const r = await app.inject({ method: 'GET', url: `/scenes/${body.id}/events` })
    expect(r.json()).toMatchObject({ ok: true, events: [{ id: 1, agent: 'planner', kind: 'plan' }] })
    expect((await app.inject({ method: 'GET', url: '/scenes/not-a-uuid/events' })).statusCode).toBe(400)
  })

  it('RF-API-02 GET /scenes/:id/public gives the editor the share slug in any tab, never the key', async () => {
    const store = memoryStore()
    const { app, body, key } = await created(store)
    const r = await app.inject({ method: 'GET', url: `/scenes/${body.id}/public` })
    expect(r.json()).toMatchObject({ ok: true, scene: { id: body.id, slug: body.slug } })
    expect(r.body).not.toContain(key)
    expect(r.body).not.toContain(hashKey(key))
    expect((await app.inject({ method: 'GET', url: '/scenes/00000000-0000-4000-8000-000000000000/public' })).statusCode).toBe(404)
    expect((await app.inject({ method: 'GET', url: '/scenes/not-a-uuid/public' })).statusCode).toBe(400)
  })

  it('RF-API-02 GET /scenes/:id/events returns each event data, so the web can tell the steps apart', async () => {
    const store = memoryStore()
    const { app, body } = await created(store)
    const check = { step: 'check', objects: 28, issues: 0, types: [], rounds: 0, stopped: null }
    store.events.push({ id: 7, scene_id: body.id, ts: '2026-12-11T00:41:00Z', agent: 'reviewer', kind: 'plan', message: 'Checked 28 object(s), no issues', data: check })
    const r = await app.inject({ method: 'GET', url: `/scenes/${body.id}/events` })
    expect(r.json().events[0]).toMatchObject({ agent: 'reviewer', kind: 'plan', data: check })
  })

  it('RF-API-03 POST /scenes/:id/messages queues an edit with the right key', async () => {
    const store = memoryStore()
    const { app, body, key } = await created(store)
    markReady(store, body.id)
    const r = await app.inject({ method: 'POST', url: `/scenes/${body.id}/messages`, payload: { text: 'Mueve el altar al centro de la plaza', key } })
    expect(r.statusCode).toBe(202)
    const { message_id } = r.json() as { message_id: string }
    expect(store.messages).toEqual([expect.objectContaining({ id: message_id, role: 'user', version: 1 })])
    expect(store.jobs.at(-1)).toMatchObject({ kind: 'edit_scene', payload: { message: 'Mueve el altar al centro de la plaza', message_id } })
  })

  it('RF-API-03 POST /scenes/:id/messages refuses a wrong key', async () => {
    const store = memoryStore()
    const { app, body } = await created(store)
    markReady(store, body.id)
    const r = await app.inject({ method: 'POST', url: `/scenes/${body.id}/messages`, payload: { text: 'Mueve el altar', key: 'x'.repeat(32) } })
    expect(r.statusCode).toBe(403)
    expect(store.jobs.filter((j) => j.kind === 'edit_scene')).toHaveLength(0)
  })

  it('RF-API-05 POST /scenes/:id/messages refuses while a version is being built', async () => {
    const store = memoryStore()
    const { app, body, key } = await created(store)
    const r = await app.inject({ method: 'POST', url: `/scenes/${body.id}/messages`, payload: { text: 'Mueve el altar', key } })
    expect(r.statusCode).toBe(409)
    expect(r.json()).toMatchObject({ error: 'busy' })
  })

  it('RF-API-04 GET /scenes/:id/versions lists the versions', async () => {
    const store = memoryStore()
    const { app, body } = await created(store)
    store.versions.push({ scene_id: body.id, version: 1, web_glb: 'w', ar_glb: 'a', export_glb: 'e', screenshot: null, created_at: 'now' })
    const r = await app.inject({ method: 'GET', url: `/scenes/${body.id}/versions` })
    expect(r.json()).toMatchObject({ ok: true, versions: [{ version: 1 }] })
  })

  it('RNF-API-02 POST /scenes rate limits by IP', async () => {
    const app = await createApp(config, memoryStore())
    const send = () => app.inject({ method: 'POST', url: '/scenes', payload: { prompt: PROMPT } })
    const codes = [(await send()).statusCode, (await send()).statusCode, (await send()).statusCode, (await send()).statusCode]
    expect(codes).toEqual([201, 201, 201, 429])
  })

  it('RNF-API-03 allows CORS only for the configured origin', async () => {
    const app = await createApp(config, null)
    const allowed = await app.inject({ method: 'GET', url: '/api/health', headers: { origin: 'https://zene.pluver.com' } })
    const blocked = await app.inject({ method: 'GET', url: '/api/health', headers: { origin: 'https://otro.com' } })
    expect(allowed.headers['access-control-allow-origin']).toBe('https://zene.pluver.com')
    expect(blocked.headers['access-control-allow-origin']).toBeUndefined()
  })

  it('RF-WRK-02 POST /scenes/:id/screenshot saves the capture of the current version', async () => {
    const store = memoryStore()
    const { app, body, key } = await created(store)
    markReady(store, body.id)
    store.versions.push({ scene_id: body.id, version: 1, web_glb: null, ar_glb: null, export_glb: null, screenshot: null, created_at: '' })
    const r = await app.inject({ method: 'POST', url: `/scenes/${body.id}/screenshot`, payload: { key, version: 1, image: PNG } })
    expect(r.statusCode).toBe(201)
    const url = `memory://scenes/${body.id}/v1/shot.png`
    expect(r.json()).toEqual({ ok: true, screenshot: url })
    expect(store.scenes[0]?.screenshot).toBe(url)
    expect(store.versions[0]?.screenshot).toBe(url)
    expect(store.files.get(`${body.id}/v1/shot.png`)?.contentType).toBe('image/png')
  })

  it('RF-WRK-02 POST /scenes/:id/screenshot refuses a wrong key, an old version and a fake image', async () => {
    const store = memoryStore()
    const { app, body, key } = await created(store)
    const send = (payload: object) => app.inject({ method: 'POST', url: `/scenes/${body.id}/screenshot`, payload })
    expect((await send({ key, version: 1, image: PNG })).json()).toMatchObject({ error: 'stale_version' })
    markReady(store, body.id)
    expect((await send({ key: 'x'.repeat(32), version: 1, image: PNG })).statusCode).toBe(403)
    expect((await send({ key, version: 2, image: PNG })).statusCode).toBe(409)
    const notPng = `data:image/png;base64,${Buffer.from('<svg onload=alert(1)>').toString('base64')}`
    expect((await send({ key, version: 1, image: notPng })).json()).toMatchObject({ error: 'invalid_image' })
    expect((await send({ key, version: 1, image: 'https://example.com/a.png' })).statusCode).toBe(400)
    expect(store.files.size).toBe(0)
  })

  it('RF-WRK-02 POST /scenes/:id/screenshot answers 413 to an image over the limit', async () => {
    const store = memoryStore()
    const { app, body, key } = await created(store)
    markReady(store, body.id)
    const huge = `data:image/png;base64,${'A'.repeat(5 * 1024 * 1024)}`
    const r = await app.inject({ method: 'POST', url: `/scenes/${body.id}/screenshot`, payload: { key, version: 1, image: huge } })
    expect(r.statusCode).toBe(413)
    expect(r.json()).toMatchObject({ error: 'too_large' })
  })

  it('RF-INF-01 still reads the Spanish variable names as a fallback', () => {
    const old = readConfig({ CORS_ORIGENES: 'https://zene.pluver.com', LIMITE_POR_MINUTO: '7' }, 'x')
    expect(old.corsOrigins).toEqual(['https://zene.pluver.com'])
    expect(old.rateLimitPerMinute).toBe(7)
    expect(old.publicWebUrl).toBe('https://zene.pluver.com')
  })
})
