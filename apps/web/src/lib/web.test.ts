import { describe, expect, it } from 'vitest'
import { createApi, type SceneEvent } from './api.ts'
import { createCapturer } from './capture.ts'
import { createPath, parseRoute } from './route.ts'
import { agentName, progressOf, sculptPending, toTimelineSteps, workState } from './timeline.ts'

const ev = (id: number, agent: string, kind: string, data?: Record<string, unknown>): SceneEvent => ({ id, ts: '2026-12-10T20:41:00Z', agent, kind, message: 'internal', data })

// A normal run in the worker's order (René, 2026-12-11 00:40).
const normalRun = (): SceneEvent[] => [
  ev(1, 'planner', 'plan', { objects: 28 }),
  ev(2, 'placer', 'plan', { step: 'search', objects: 28, assets: 14, missing: [] }),
  ev(3, 'reviewer', 'reject', { round: 1, issues: [{ type: 'floating', objects: [3] }, { type: 'overlap', objects: [4, 5] }] }),
  ev(4, 'validator', 'fix', { round: 1, fixed: 3, remaining: 0 }),
  ev(5, 'reviewer', 'plan', { step: 'check', objects: 28, issues: 0, types: [], rounds: 1, stopped: null }),
  ev(6, 'validator', 'plan', { step: 'build', objects: 28, files: 3, missing: [] }),
  ev(7, 'reviewer', 'done', { version: 1, objects: 28, issues: 0, cost_usd: 0.026 }),
]

describe('web', () => {
  it('RF-FE-02 routes match the links the API hands out, and the edit key comes from the query', () => {
    expect(parseRoute('/', '')).toEqual({ name: 'landing' })
    expect(parseRoute('/crear', '')).toEqual({ name: 'create', prompt: '' })
    expect(parseRoute('/crear', '?prompt=Un%20templo%20maya')).toEqual({ name: 'create', prompt: 'Un templo maya' })
    expect(parseRoute('/crear/', '?prompt=x')).toEqual({ name: 'create', prompt: 'x' })
    expect(parseRoute('/crear', `?prompt=${'a'.repeat(600)}`)).toEqual({ name: 'create', prompt: 'a'.repeat(500) })
    expect(parseRoute('/crear/otra', '')).toEqual({ name: 'not_found' })
    expect(parseRoute('/c/3f2a', '?key=abc')).toEqual({ name: 'editor', id: '3f2a', key: 'abc' })
    expect(parseRoute('/c/3f2a', '')).toEqual({ name: 'editor', id: '3f2a', key: '' })
    expect(parseRoute('/s/templo-k7m2', '')).toEqual({ name: 'public', slug: 'templo-k7m2' })
    expect(parseRoute('/ar/templo-k7m2', '')).toEqual({ name: 'ar', slug: 'templo-k7m2' })
    expect(parseRoute('/x/y/z', '')).toEqual({ name: 'not_found' })
    expect(parseRoute('/s/<script>', '')).toEqual({ name: 'not_found' })
  })

  it('RF-FE-01 the landing hands its text to the creator without sending it', () => {
    expect(createPath('')).toBe('/crear')
    expect(createPath('   ')).toBe('/crear')
    const path = createPath(' Un castillo con patio & fuente ')
    expect(path).toBe('/crear?prompt=Un+castillo+con+patio+%26+fuente')
    const url = new URL(path, 'https://zene.pluver.com')
    expect(parseRoute(url.pathname, url.search)).toEqual({ name: 'create', prompt: 'Un castillo con patio & fuente' })
  })

  it('RF-UX-02 the five worker agents show with the four design names', () => {
    expect(agentName('planner')).toBe('Planificador')
    expect(agentName('placer')).toBe('Buscador')
    expect(agentName('validator')).toBe('Constructor')
    expect(agentName('reviewer')).toBe('Revisor')
    expect(agentName('meshy')).toBe('Constructor')
  })

  it('RF-AG-05 RF-UX-03 a normal run shows the four agents, each doing its part', () => {
    const steps = toTimelineSteps(normalRun())
    expect(new Set(steps.map((s) => s.agent))).toEqual(new Set(['Planificador', 'Buscador', 'Constructor', 'Revisor']))
    expect(steps.map((s) => s.agent)).toEqual(['Planificador', 'Buscador', 'Revisor', 'Constructor', 'Revisor', 'Constructor', 'Revisor'])
  })

  it('RF-AG-05 each data.step gets its own sentence with the numbers, never the internal message', () => {
    const [plan, search, reject, fix, check, build, done] = toTimelineSteps(normalRun()).map((s) => s.message)
    expect(plan).toBe('Planeé la escena con 28 objetos.')
    expect(search).toBe('Busqué 14 piezas en el catálogo.')
    expect(reject).toBe('Rechacé el acomodo: 2 problemas (objetos flotando y objetos encimados).')
    expect(fix).toBe('Corregí 3 problemas.')
    expect(check).toBe('Revisé 28 objetos, sin problemas.')
    expect(build).toBe('Armé la escena con 28 objetos.')
    expect(done).toBe('Tu escena está lista: 28 objetos.')
    const [missing] = toTimelineSteps([ev(1, 'placer', 'plan', { step: 'search', assets: 14, missing: ['kenney/altar'] })])
    expect(missing?.message).toBe('Busqué 14 piezas en el catálogo. 1 no está y saldrá como caja.')
    const [stopped] = toTimelineSteps([ev(1, 'reviewer', 'plan', { step: 'check', objects: 1, issues: 2, stopped: 'turns' })])
    expect(stopped?.message).toBe('Revisé 1 objeto: 2 problemas quedaron sin resolver. Me detuve por el tope de intentos.')
    const [edit] = toTimelineSteps([ev(1, 'planner', 'plan', { edit: true })])
    expect(edit?.message).toBe('Preparé los cambios que pediste.')
  })

  it('RF-UX-02 a fix round that fixed nothing yet says it moved the pieces and how many problems are left', () => {
    // Real case, trap-dense eval (eval-21c0bdfa): round 1 moved the pieces and left 12 problems.
    const [none, some, one] = toTimelineSteps([
      ev(1, 'validator', 'fix', { round: 1, fixed: 0, remaining: 12 }),
      ev(2, 'validator', 'fix', { round: 2, fixed: 4, remaining: 2 }),
      ev(3, 'validator', 'fix', { round: 3, fixed: 1, remaining: 1 }),
    ]).map((s) => s.message)
    expect(none).toBe('Reacomodé las piezas. Quedan 12 problemas.')
    expect(some).toBe('Corregí 4 problemas. Quedan 2.')
    expect(one).toBe('Corregí 1 problema. Queda 1.')
  })

  it('RF-AG-05 progress follows data.step: search is Modelos, check and build are Revisión, done is Lista', () => {
    const run = normalRun()
    expect(progressOf(run.slice(0, 1)).step).toBe(2)
    expect(progressOf(run.slice(0, 2)).step).toBe(3)
    expect(progressOf(run.slice(0, 3))).toMatchObject({ step: 4, rejected: true })
    expect(progressOf(run.slice(0, 5))).toMatchObject({ step: 4, rejected: false })
    expect(progressOf(run.slice(0, 6)).percent).toBeGreaterThan(progressOf(run.slice(0, 5)).percent)
    expect(progressOf(run)).toMatchObject({ step: 5, percent: 100 })
  })

  it('RF-UX-02 the timeline speaks Spanish in first person and highlights the rejection and its fix', () => {
    // Without data (an API that does not return it yet) every kind still gets a Spanish sentence.
    const steps = toTimelineSteps([ev(1, 'planner', 'plan'), ev(2, 'reviewer', 'reject'), ev(3, 'validator', 'fix'), ev(4, 'reviewer', 'done')])
    expect(steps.map((s) => s.kind)).toEqual(['normal', 'rejected', 'corrected', 'done'])
    expect(steps[1]?.agent).toBe('Revisor')
    expect(steps.every((s) => !s.message.includes('internal'))).toBe(true)
  })

  it('RF-UX-05 an edit counts only the events after the message: working until a new done arrives', () => {
    const events = [ev(1, 'planner', 'plan'), ev(2, 'planner', 'done')]
    expect(workState(events)).toBe('ready')
    expect(workState(events, 2)).toBe('working')
    expect(workState([...events, ev(3, 'planner', 'plan'), ev(4, 'planner', 'error')], 2)).toBe('failed')
    expect(progressOf(events, 2).step).toBe(1)
    expect(progressOf([...events, ev(3, 'reviewer', 'reject')], 2)).toMatchObject({ step: 4, rejected: true })
  })

  it('RF-FE-01 creating a scene posts the prompt and returns the links, and a failure keeps the API message', async () => {
    const calls: { url: string; body: string }[] = []
    const ok = createApi(async (url, init) => {
      calls.push({ url: String(url), body: String(init?.body) })
      return new Response(JSON.stringify({ ok: true, id: 'i', slug: 's', url: 'u', edit_url: 'e' }), { status: 201 })
    })
    const r = await ok.createScene('un templo maya')
    expect(r).toMatchObject({ ok: true, value: { slug: 's' } })
    expect(calls[0]?.url.endsWith('/scenes')).toBe(true)
    expect(JSON.parse(calls[0]?.body ?? '{}')).toEqual({ prompt: 'un templo maya' })

    const busy = createApi(async () => new Response(JSON.stringify({ ok: false, error: 'busy', message: 'Espera a que termine esta versión.' }), { status: 409 }))
    expect(await busy.sendMessage('i', 'k', 'mueve el altar')).toMatchObject({ ok: false, status: 409, error: 'busy' })

    const down = createApi(async () => {
      throw new TypeError('failed')
    })
    expect(await down.getEvents('i')).toMatchObject({ ok: false, error: 'network' })
  })

  it('RF-API-02 an editor in another tab finds the share slug by the scene id', async () => {
    const urls: string[] = []
    const api = createApi(async (url) => {
      urls.push(String(url))
      return new Response(JSON.stringify({ ok: true, scene: { id: 'i-1', slug: 'abcd1234', prompt: 'un museo' } }), { status: 200 })
    })
    expect(await api.getSceneById('i-1')).toMatchObject({ ok: true, value: { slug: 'abcd1234', prompt: 'un museo' } })
    expect(urls[0]?.endsWith('/scenes/i-1/public')).toBe(true)
  })

  it('RF-WRK-02 the editor saves one capture per ready version, and a stale version is not retried', async () => {
    const saved: number[] = []
    let answer: 'ok' | 'stale' | 'down' = 'ok'
    const capture = createCapturer(async (version) => {
      saved.push(version)
      if (answer === 'stale') return { ok: false, status: 409, error: 'stale_version', message: '' }
      if (answer === 'down') return { ok: false, status: 0, error: 'network', message: '' }
      return { ok: true, value: { screenshot: 'u' } }
    })
    const take = () => 'data:image/png;base64,AAAA'
    expect(await capture(1, take)).toBe('saved')
    expect(await capture(1, take)).toBe('skipped')
    answer = 'stale'
    expect(await capture(2, take)).toBe('stale')
    expect(await capture(2, take)).toBe('skipped')
    answer = 'down'
    expect(await capture(3, take)).toBe('failed')
    answer = 'ok'
    expect(await capture(3, take)).toBe('saved')
    expect(await capture(4, () => null)).toBe('failed')
    expect(saved).toEqual([1, 2, 3, 3])
  })

  it('RF-WRK-02 saving a capture posts the key, the version and the image', async () => {
    let sent: unknown = null
    const api = createApi(async (url, init) => {
      sent = { url, body: JSON.parse(String(init?.body)) }
      return new Response(JSON.stringify({ ok: true, screenshot: 'https://x/shot.png' }), { status: 201 })
    })
    const r = await api.saveScreenshot('scene-1', 'k'.repeat(32), 2, 'data:image/png;base64,AAAA')
    expect(r).toEqual({ ok: true, value: { ok: true, screenshot: 'https://x/shot.png' } })
    expect(sent).toMatchObject({ url: expect.stringMatching(/\/scenes\/scene-1\/screenshot$/), body: { key: 'k'.repeat(32), version: 2, image: 'data:image/png;base64,AAAA' } })
  })
})

describe('D-6 Meshy in the timeline', () => {
  const sculpt = (id: number, status: string, reason?: string) => ev(id, 'meshy', 'plan', { step: 'sculpt', status, label: 'Chac Mool', ...(reason ? { reason } : {}) })
  const NOW = new Date('2026-12-10T20:45:00Z').getTime()

  it('D-6 says what Meshy did, in Spanish and English, under the Constructor', () => {
    const steps = toTimelineSteps([sculpt(1, 'requested'), sculpt(2, 'ready'), sculpt(3, 'skipped', 'cap')])
    expect(steps.map((s) => s.agent)).toEqual(['Constructor', 'Constructor', 'Constructor'])
    expect(steps[0]?.message).toBe('Pedí a Meshy la pieza que falta: Chac Mool. Mientras se hace, sale como caja.')
    expect(steps[2]?.message).toBe('La pieza Chac Mool se queda como caja. Se llegó al tope de piezas de hoy.')
    expect(toTimelineSteps([sculpt(1, 'ready')], 'en')[0]?.message).toContain('made with Meshy arrived: Chac Mool')
  })

  it('D-6 a Meshy note after done keeps the scene ready, and the editor keeps polling until the new version', () => {
    const created = [ev(1, 'planner', 'plan'), sculpt(2, 'requested'), ev(3, 'reviewer', 'done')]
    expect(workState(created)).toBe('ready')
    expect(sculptPending(created, NOW)).toBe(true)
    const arrived = [...created, sculpt(4, 'ready')]
    expect(workState(arrived)).toBe('ready')
    expect(sculptPending(arrived, NOW)).toBe(true)
    const rebuilt = [...arrived, ev(5, 'validator', 'plan', { step: 'build' }), ev(6, 'reviewer', 'done')]
    expect(sculptPending(rebuilt, NOW)).toBe(false)
    expect(sculptPending([...created, sculpt(4, 'skipped', 'failed')], NOW)).toBe(false)
    expect(workState([...created, sculpt(4, 'skipped', 'failed')])).toBe('ready')
  })

  it('D-6 says when there are no Meshy credits left today, without waiting for a piece', () => {
    const note = ev(2, 'meshy', 'plan', { step: 'sculpt', status: 'unavailable', label: '', reason: 'cap' })
    const steps = toTimelineSteps([note])
    expect(steps[0]?.message).toBe('Hoy ya no quedan créditos de Meshy: si falta una pieza, uso la más parecida del catálogo.')
    expect(toTimelineSteps([note], 'en')[0]?.message).toBe('No Meshy credits left today: if a piece is missing, I use the closest one in the catalog.')
    const created = [ev(1, 'planner', 'plan'), note, ev(3, 'reviewer', 'done')]
    expect(workState(created)).toBe('ready')
    expect(sculptPending(created, NOW)).toBe(false)
  })

  it('D-6 a request with no answer for 20 minutes stops the polling', () => {
    expect(sculptPending([sculpt(1, 'requested')], NOW + 20 * 60_000)).toBe(false)
  })
})
