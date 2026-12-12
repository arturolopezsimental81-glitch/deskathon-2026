// Client of the Zene API: create a scene, ask for a change, and wait until the agents finish.
// fetch and sleep come in as arguments so the tests run without network or real waits.

import type { SceneDoc } from '@zene/scene-core'

export const DEFAULT_API_URL = 'https://api-zene.pluver.com'

export interface PublicScene {
  id: string
  slug: string
  title: string | null
  status: 'queued' | 'running' | 'ready' | 'failed'
  version: number
  doc?: SceneDoc | null
}

export interface SceneEvent {
  id: number
  agent: string
  kind: string
  /** Internal note in English: never shown (see progress.ts). */
  message: string
  /** Step and numbers of the event (data.step: 'search' | 'check' | 'build' | 'sculpt'). */
  data?: Record<string, unknown> | null
}

export interface Created {
  id: string
  slug: string
  url: string
  edit_url: string
}

/** An error the person can read: the API's own message when it sends one. */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly code: string,
  ) {
    super(message)
  }
}

export interface ClientOptions {
  baseUrl?: string
  fetch?: typeof fetch
  sleep?: (ms: number) => Promise<void>
  now?: () => number
}

const realSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

export function createClient(options: ClientOptions = {}) {
  const baseUrl = (options.baseUrl ?? DEFAULT_API_URL).replace(/\/+$/, '')
  const http = options.fetch ?? fetch
  const sleep = options.sleep ?? realSleep
  const now = options.now ?? Date.now

  async function call<T>(path: string, init?: { method: 'POST'; body: unknown }): Promise<T> {
    let res: Response
    try {
      res = await http(`${baseUrl}${path}`, {
        method: init?.method ?? 'GET',
        headers: init ? { 'content-type': 'application/json' } : undefined,
        body: init ? JSON.stringify(init.body) : undefined,
      })
    } catch (error) {
      throw new ApiError(`No se pudo conectar con ${baseUrl}: ${error instanceof Error ? error.message : String(error)}`, 'network')
    }
    const body = (await res.json().catch(() => null)) as ({ ok?: boolean; error?: string; message?: string } & T) | null
    if (!res.ok || !body || body.ok === false) {
      throw new ApiError(body?.message ?? `La API respondió ${res.status}`, body?.error ?? `http_${res.status}`)
    }
    return body
  }

  return {
    baseUrl,
    create: (prompt: string) => call<Created>('/scenes', { method: 'POST', body: { prompt } }),
    edit: (id: string, text: string, key: string) =>
      call<{ version: number }>(`/scenes/${encodeURIComponent(id)}/messages`, { method: 'POST', body: { text, key } }),
    scene: async (id: string) => (await call<{ scene: PublicScene }>(`/scenes/${encodeURIComponent(id)}/public`)).scene,
    events: async (id: string) => (await call<{ events: SceneEvent[] }>(`/scenes/${encodeURIComponent(id)}/events`)).events,

    /**
     * Polls until the scene is ready at `minVersion` or later, or failed. Reports each timeline event
     * after `afterEventId` once. Throws on failure or after `timeoutMs`.
     */
    async waitReady(
      id: string,
      {
        minVersion = 1,
        timeoutMs = 300_000,
        intervalMs = 2500,
        afterEventId = 0,
        onEvent,
      }: { minVersion?: number; timeoutMs?: number; intervalMs?: number; afterEventId?: number; onEvent?: (e: SceneEvent) => void } = {},
    ): Promise<PublicScene> {
      const deadline = now() + timeoutMs
      let seen = afterEventId
      for (;;) {
        if (onEvent) {
          const events = await this.events(id).catch(() => [] as SceneEvent[])
          for (const e of events) {
            if (e.id <= seen) continue
            onEvent(e)
            seen = e.id
          }
        }
        const scene = await this.scene(id)
        if (scene.status === 'failed') throw new ApiError('Los agentes no pudieron terminar la escena. Intenta de nuevo con otras palabras.', 'failed')
        if (scene.status === 'ready' && scene.version >= minVersion) return scene
        if (now() >= deadline) throw new ApiError(`La escena no estuvo lista en ${Math.round(timeoutMs / 1000)} s. Sigue en ${baseUrl}/scenes/${id}/public`, 'timeout')
        await sleep(intervalMs)
      }
    },
  }
}

export type Client = ReturnType<typeof createClient>
