// Thin client for api-zene.pluver.com. The web only writes through the API (RNF-FE-02).
// Error messages come from the API already in Spanish; network failures get a Spanish fallback. The
// screens show them through `apiErrorText` (i18n.ts), which translates them by code (RF-UX-12).

import { translate } from './i18n.ts'

export const API_URL = ((import.meta.env.VITE_API_URL as string | undefined) || 'https://api-zene.pluver.com').replace(/\/$/, '')

export type SceneStatus = 'queued' | 'running' | 'ready' | 'failed'

export interface PublicScene {
  id: string
  slug: string
  prompt: string
  title: string | null
  status: SceneStatus
  version: number
  web_glb: string | null
  ar_glb: string | null
  export_glb: string | null
  screenshot: string | null
  created_at: string
}

export interface SceneEvent {
  id: number
  ts: string
  agent: string
  kind: string
  /** Internal note in English: never shown. */
  message: string
  /** Numbers and step of the event (data.step: 'search' | 'check' | 'build'). Optional until the API returns it. */
  data?: Record<string, unknown> | null
}

export interface SceneVersion {
  version: number
  web_glb: string | null
  ar_glb: string | null
  export_glb: string | null
  screenshot: string | null
  created_at: string
}

export interface CreatedScene {
  id: string
  slug: string
  url: string
  edit_url: string
}

export type ApiResult<T> = { ok: true; value: T } | { ok: false; status: number; error: string; message: string }

const NETWORK_MESSAGE = translate('es', 'error.network')

type Fetch = typeof fetch

async function call<T>(fetchFn: Fetch, path: string, init?: RequestInit): Promise<ApiResult<T>> {
  let res: Response
  try {
    res = await fetchFn(`${API_URL}${path}`, {
      ...init,
      headers: init?.body ? { 'content-type': 'application/json' } : undefined,
    })
  } catch {
    return { ok: false, status: 0, error: 'network', message: NETWORK_MESSAGE }
  }
  let body: Record<string, unknown> = {}
  try {
    body = (await res.json()) as Record<string, unknown>
  } catch {
    // Some proxies answer errors with HTML; fall through with an empty body.
  }
  if (!res.ok || body['ok'] !== true) {
    return {
      ok: false,
      status: res.status,
      error: typeof body['error'] === 'string' ? body['error'] : 'unknown',
      message: typeof body['message'] === 'string' ? body['message'] : NETWORK_MESSAGE,
    }
  }
  return { ok: true, value: body as T }
}

export function createApi(fetchFn: Fetch = (...args) => fetch(...args)) {
  return {
    /** RF-API-01 */
    createScene: async (prompt: string): Promise<ApiResult<CreatedScene>> =>
      call<CreatedScene>(fetchFn, '/scenes', { method: 'POST', body: JSON.stringify({ prompt }) }),
    /** RF-API-02 */
    getScene: async (slug: string): Promise<ApiResult<PublicScene>> => {
      const r = await call<{ scene: PublicScene }>(fetchFn, `/scenes/${encodeURIComponent(slug)}`)
      return r.ok ? { ok: true, value: r.value.scene } : r
    },
    /** RF-API-02: the same public view by id, for an editor opened in a tab that did not create the scene */
    getSceneById: async (id: string): Promise<ApiResult<PublicScene>> => {
      const r = await call<{ scene: PublicScene }>(fetchFn, `/scenes/${encodeURIComponent(id)}/public`)
      return r.ok ? { ok: true, value: r.value.scene } : r
    },
    /** RF-API-02 */
    getEvents: async (id: string): Promise<ApiResult<SceneEvent[]>> => {
      const r = await call<{ events: SceneEvent[] }>(fetchFn, `/scenes/${encodeURIComponent(id)}/events`)
      return r.ok ? { ok: true, value: r.value.events } : r
    },
    /** RF-API-04, newest first */
    getVersions: async (id: string): Promise<ApiResult<SceneVersion[]>> => {
      const r = await call<{ versions: SceneVersion[] }>(fetchFn, `/scenes/${encodeURIComponent(id)}/versions`)
      return r.ok ? { ok: true, value: r.value.versions } : r
    },
    /** RF-API-03 */
    sendMessage: async (id: string, key: string, text: string): Promise<ApiResult<{ message_id: string; version: number }>> =>
      call(fetchFn, `/scenes/${encodeURIComponent(id)}/messages`, { method: 'POST', body: JSON.stringify({ text, key }) }),
    /**
     * RF-WRK-02: the capture of the version on screen, as `ModelView`'s `screenshot()` gives it (a PNG
     * data URL). Only with the edit key. Answers 409 `stale_version` if a newer version exists.
     */
    saveScreenshot: async (id: string, key: string, version: number, image: string): Promise<ApiResult<{ screenshot: string }>> =>
      call(fetchFn, `/scenes/${encodeURIComponent(id)}/screenshot`, { method: 'POST', body: JSON.stringify({ key, version, image }) }),
  }
}

export type Api = ReturnType<typeof createApi>
