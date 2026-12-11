import { describe, expect, it } from 'vitest'
import { createClient, type PublicScene, type SceneEvent } from './api.ts'

const DOC = {
  version: 1,
  title: 'Templo maya',
  prompt: 'Un templo maya',
  grid: { w: 8, d: 8 },
  entrance: { x: 4, z: 0, side: 's' as const },
  walls: [],
  objects: [],
}

function fakeApi(states: Partial<PublicScene>[], events: SceneEvent[] = []) {
  const calls: { url: string; method: string; body?: unknown }[] = []
  let polls = 0
  const fakeFetch = (async (url: string, init?: RequestInit) => {
    const method = init?.method ?? 'GET'
    calls.push({ url, method, body: init?.body ? JSON.parse(String(init.body)) : undefined })
    const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status })
    if (url.includes('missing')) return json(404, { ok: false, error: 'not_found', message: 'Esta escena no existe.' })
    if (method === 'POST' && url.endsWith('/scenes')) {
      return json(201, { ok: true, id: 's1', slug: 'templo', url: 'https://zene.pluver.com/s/templo', edit_url: 'https://zene.pluver.com/c/s1?key=k' })
    }
    if (method === 'POST' && url.endsWith('/messages')) return json(202, { ok: true, version: 2 })
    if (url.endsWith('/events')) return json(200, { ok: true, events: events.slice(0, polls) })
    if (url.endsWith('/public')) {
      const state = states[Math.min(polls++, states.length - 1)]
      return json(200, { ok: true, scene: { id: 's1', slug: 'templo', title: null, version: 0, ...state } })
    }
    return json(500, { ok: false, error: 'unexpected' })
  }) as typeof globalThis.fetch
  return { fetch: fakeFetch, calls }
}

const instant = { sleep: async () => undefined }

describe('zene CLI client', () => {
  it('RF-05 create posts the prompt and waitReady polls until the scene is ready, reporting each event once', async () => {
    const events = [
      { id: 1, agent: 'planner', kind: 'plan', message: 'Planeé el templo' },
      { id: 2, agent: 'reviewer', kind: 'done', message: 'Listo' },
    ]
    const { fetch, calls } = fakeApi([{ status: 'queued' }, { status: 'running' }, { status: 'ready', version: 1, doc: DOC }], events)
    const client = createClient({ baseUrl: 'https://api.test/', fetch, ...instant })
    expect(await client.create('Un templo maya')).toMatchObject({ id: 's1' })
    expect(calls[0]).toEqual({ url: 'https://api.test/scenes', method: 'POST', body: { prompt: 'Un templo maya' } })
    const seen: string[] = []
    const scene = await client.waitReady('s1', { onEvent: (e) => seen.push(e.message) })
    expect(scene).toMatchObject({ status: 'ready', doc: DOC })
    expect(seen).toEqual(['Planeé el templo', 'Listo'])
  })

  it('RF-05 waitReady waits for the edited version, not the old ready one', async () => {
    const { fetch } = fakeApi([{ status: 'ready', version: 1 }, { status: 'ready', version: 1 }, { status: 'ready', version: 2, doc: DOC }])
    const scene = await createClient({ fetch, ...instant }).waitReady('s1', { minVersion: 2 })
    expect(scene.version).toBe(2)
  })

  it('RF-05 waitReady skips the events of earlier versions', async () => {
    const events = [
      { id: 4, agent: 'reviewer', kind: 'done', message: 'Version 1 is ready' },
      { id: 9, agent: 'planner', kind: 'plan', message: 'Planned the edit' },
    ]
    // The fake reveals one more event per poll, so the scene turns ready on the third poll.
    const { fetch } = fakeApi([{ status: 'running' }, { status: 'running' }, { status: 'ready', version: 2, doc: DOC }], events)
    const seen: string[] = []
    await createClient({ fetch, ...instant }).waitReady('s1', { minVersion: 2, afterEventId: 4, onEvent: (e) => seen.push(e.message) })
    expect(seen).toEqual(['Planned the edit'])
  })

  it('RF-05 waitReady stops when the agents fail or time runs out', async () => {
    const failed = fakeApi([{ status: 'running' }, { status: 'failed' }])
    await expect(createClient({ fetch: failed.fetch, ...instant }).waitReady('s1')).rejects.toMatchObject({ code: 'failed' })
    let t = 0
    const slow = fakeApi([{ status: 'running' }])
    const client = createClient({ fetch: slow.fetch, sleep: async (ms) => void (t += ms), now: () => t })
    await expect(client.waitReady('s1', { timeoutMs: 10_000, intervalMs: 2500 })).rejects.toMatchObject({ code: 'timeout' })
  })

  it('RF-05 surfaces the API message on errors', async () => {
    const { fetch } = fakeApi([])
    await expect(createClient({ fetch }).scene('missing')).rejects.toMatchObject({ code: 'not_found', message: 'Esta escena no existe.' })
  })

  it('RF-05 edit sends the text and the key', async () => {
    const { fetch, calls } = fakeApi([])
    expect(await createClient({ fetch }).edit('s1', 'Agrega una fuente', 'k')).toMatchObject({ version: 2 })
    expect(calls[0]?.body).toEqual({ text: 'Agrega una fuente', key: 'k' })
  })
})
