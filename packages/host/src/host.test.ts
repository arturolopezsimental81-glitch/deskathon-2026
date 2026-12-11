import { describe, expect, it, vi } from 'vitest'
import type { DeskaActionCall, DeskaApi } from './deska.ts'
import { deskaHost } from './host.ts'

function fakeDeska(place: DeskaApi['place'] = 'panel') {
  const data = new Map<string, unknown>()
  const listeners: ((call: DeskaActionCall) => void)[] = []
  const respond = vi.fn(async () => true as const)
  const visibility: ((p: { visible: boolean; idle: boolean }) => void)[] = []
  const deska = {
    place,
    visible: place !== 'connector',
    ready: async () => ({ panel: { id: 'x', name: 'x', version: '0', dev: true }, place, theme: { mode: 'dark', tokens: {} }, locale: 'es-MX' }),
    on: (name: string, fn: (payload: unknown) => void) => {
      if (name === 'visibility') {
        visibility.push(fn as (p: { visible: boolean; idle: boolean }) => void)
        return () => undefined
      }
      const listener = fn as (call: DeskaActionCall) => void
      listeners.push(listener)
      return () => listeners.splice(listeners.indexOf(listener), 1)
    },
    storage: {
      get: async (k: string) => data.get(k) ?? null,
      set: async (k: string, v: unknown) => (data.set(k, v), true as const),
      remove: async (k: string) => (data.delete(k), true as const),
      keys: async () => [...data.keys()],
    },
    files: {
      put: async () => ({ id: 'file-1', type: 'image/png', size: 3, createdAt: 0 }),
      get: async () => null,
      save: async () => true,
    },
    clipboard: { write: async () => true as const },
    agent: { respond },
  } as unknown as DeskaApi
  const call = (c: DeskaActionCall) => listeners.forEach((fn) => fn(c))
  return { deska, call, respond, listeners, visibility }
}

describe('deskaHost', () => {
  it('RF-05 answers each agent action with the handler result and its call id', async () => {
    const { deska, call, respond } = fakeDeska()
    deskaHost(deska).onAgentAction(async (action, input) => ({ ok: true, revision: `${action}-${String((input as { n: number }).n)}` }))
    call({ callId: 'c1', action: 'create_scene', input: { n: 7 } })
    await vi.waitFor(() => expect(respond).toHaveBeenCalledWith('c1', { ok: true, revision: 'create_scene-7' }))
  })

  it('RF-05 answers failed when the handler throws, so the call never hangs for 30 s', async () => {
    const { deska, call, respond } = fakeDeska()
    deskaHost(deska).onAgentAction(async () => {
      throw new Error('boom')
    })
    call({ callId: 'c2', action: 'get_scene', input: {} })
    await vi.waitFor(() => expect(respond).toHaveBeenCalledWith('c2', { ok: false, error: 'failed' }))
  })

  it('RF-05 stops answering after unsubscribe', () => {
    const { deska, listeners } = fakeDeska()
    const stop = deskaHost(deska).onAgentAction(async () => ({ ok: true }))
    expect(listeners).toHaveLength(1)
    stop()
    expect(listeners).toHaveLength(0)
  })

  it('RF-05 reports the page as active only when it is visible and not idle', () => {
    const { deska, visibility } = fakeDeska()
    const seen: boolean[] = []
    deskaHost(deska).onActive((a) => seen.push(a))
    for (const p of [{ visible: true, idle: false }, { visible: true, idle: true }, { visible: false, idle: false }]) visibility.forEach((fn) => fn(p))
    expect(seen).toEqual([true, false, false])
  })

  it('RF-05 knows the hidden connector page, keeps images in deska.files and round-trips storage', async () => {
    const { deska } = fakeDeska('connector')
    const host = deskaHost(deska)
    expect(host.hidden).toBe(true)
    expect(await host.keepImage(new Blob(['png']))).toBe('file-1')
    expect(await host.storage.get('missing')).toBeNull()
    await host.storage.set('scene', { title: 'Templo' })
    expect(await host.storage.get('scene')).toEqual({ title: 'Templo' })
  })
})
