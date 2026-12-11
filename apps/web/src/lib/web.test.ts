import { describe, expect, it } from 'vitest'
import { createApi, type SceneEvent } from './api.ts'
import { createCapturer } from './capture.ts'
import { parseRoute } from './route.ts'
import { agentName, progressOf, toTimelineSteps, workState } from './timeline.ts'

const ev = (id: number, agent: string, kind: string): SceneEvent => ({ id, ts: '2026-12-10T20:41:00Z', agent, kind, message: 'internal' })

describe('web', () => {
  it('RF-FE-02 routes match the links the API hands out, and the edit key comes from the query', () => {
    expect(parseRoute('/', '')).toEqual({ name: 'home' })
    expect(parseRoute('/c/3f2a', '?key=abc')).toEqual({ name: 'editor', id: '3f2a', key: 'abc' })
    expect(parseRoute('/c/3f2a', '')).toEqual({ name: 'editor', id: '3f2a', key: '' })
    expect(parseRoute('/s/templo-k7m2', '')).toEqual({ name: 'public', slug: 'templo-k7m2' })
    expect(parseRoute('/ar/templo-k7m2', '')).toEqual({ name: 'ar', slug: 'templo-k7m2' })
    expect(parseRoute('/x/y/z', '')).toEqual({ name: 'not_found' })
    expect(parseRoute('/s/<script>', '')).toEqual({ name: 'not_found' })
  })

  it('RF-UX-02 the five worker agents show with the four design names', () => {
    expect(agentName('planner')).toBe('Planificador')
    expect(agentName('placer')).toBe('Buscador')
    expect(agentName('meshy')).toBe('Constructor')
    expect(agentName('validator')).toBe('Revisor')
    expect(agentName('reviewer')).toBe('Revisor')
  })

  it('RF-UX-02 the timeline speaks Spanish in first person and highlights the rejection and its fix', () => {
    const steps = toTimelineSteps([ev(1, 'planner', 'plan'), ev(2, 'validator', 'reject'), ev(3, 'placer', 'fix'), ev(4, 'planner', 'done')])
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
    expect(progressOf([...events, ev(3, 'validator', 'reject')], 2)).toMatchObject({ step: 4, rejected: true })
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
