// RF-MSH-01: the Meshy API, text to 3D, mesh only (docs.meshy.ai/en/api/v2/text-to-3d, read 11 Dec 2026).
// One call makes the mesh with no texture (`should_texture: false`); the worker paints it with one
// flat color so it matches the catalog. meshy-t2.5 costs 5 credits per mesh. The key never leaves
// the worker and is never printed.

const BASE_URL = 'https://api.meshy.ai/openapi/v2'
export const MESHY_MODEL = 'meshy-t2.5'
/** Credits of one mesh with MESHY_MODEL and no texture (Meshy pricing page, 11 Dec 2026). */
export const MESHY_CREDITS_PER_PIECE = 5
const TARGET_POLYCOUNT = 8000
const REQUEST_TIMEOUT_MS = 30_000
const DOWNLOAD_TIMEOUT_MS = 120_000
const MAX_GLB_BYTES = 40 * 1024 * 1024
const DEFAULT_POLL_MS = 10_000

export type MeshyStatus = 'PENDING' | 'IN_PROGRESS' | 'SUCCEEDED' | 'FAILED' | 'CANCELED'

export interface MeshyTask {
  status: MeshyStatus
  progress: number
  glbUrl: string | null
  credits: number | null
  error: string | null
}

/** An error from Meshy. `permanent` means a retry will not help (no credits, bad key, blocked prompt). */
export class MeshyError extends Error {
  readonly permanent: boolean
  readonly status: number | null
  constructor(message: string, permanent: boolean, status: number | null = null) {
    super(message)
    this.name = 'MeshyError'
    this.permanent = permanent
    this.status = status
  }
}

export interface MeshyClient {
  /** Starts a mesh and returns Meshy's task id. */
  createTask(prompt: string): Promise<string>
  getTask(taskId: string): Promise<MeshyTask>
  download(url: string): Promise<Uint8Array>
  /** How long to wait before the next poll, from Meshy's Retry-After. */
  pollDelayMs(): number
}

type Fetch = typeof fetch

const PERMANENT_STATUS = new Set([400, 401, 402, 403, 404, 422])

/** What a non-2xx answer means, without echoing anything from the request. */
async function failure(res: Response, what: string): Promise<MeshyError> {
  let detail = ''
  try {
    const body = (await res.json()) as { code?: unknown; message?: unknown }
    detail = [body.code, body.message].filter((v) => typeof v === 'string').join(': ').slice(0, 200)
  } catch {
    detail = ''
  }
  const permanent = PERMANENT_STATUS.has(res.status)
  return new MeshyError(`Meshy ${what} answered ${res.status}${detail ? ` (${detail})` : ''}`, permanent, res.status)
}

/** "fetch failed" says nothing: the cause (DNS, reset, TLS) is what helps. */
function networkReason(error: unknown): string {
  if (!(error instanceof Error)) return String(error)
  const cause = error.cause instanceof Error ? `: ${error.cause.message}` : ''
  return `${error.message}${cause}`.slice(0, 200)
}

const STATUSES: readonly MeshyStatus[] = ['PENDING', 'IN_PROGRESS', 'SUCCEEDED', 'FAILED', 'CANCELED']

/** Reads a task object, accepting only the fields the worker uses. */
export function readTask(raw: unknown): MeshyTask {
  const t = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>
  const status = STATUSES.find((s) => s === t['status'])
  if (!status) throw new MeshyError(`Meshy task has an unknown status: ${String(t['status']).slice(0, 40)}`, false)
  const output = (typeof t['output'] === 'object' && t['output'] !== null ? t['output'] : {}) as Record<string, unknown>
  const urls = (typeof output['model_urls'] === 'object' && output['model_urls'] !== null ? output['model_urls'] : {}) as Record<string, unknown>
  const legacyUrls = (typeof t['model_urls'] === 'object' && t['model_urls'] !== null ? t['model_urls'] : {}) as Record<string, unknown>
  const glb = urls['glb'] ?? legacyUrls['glb']
  const err = t['task_error'] as { message?: unknown } | null | undefined
  return {
    status,
    progress: typeof t['progress'] === 'number' ? t['progress'] : 0,
    glbUrl: typeof glb === 'string' && glb.startsWith('https://') ? glb : null,
    credits: typeof t['consumed_credits'] === 'number' ? t['consumed_credits'] : null,
    error: err && typeof err.message === 'string' && err.message ? err.message.slice(0, 200) : null,
  }
}

export function meshyClient(apiKey: string, fetchFn: Fetch = fetch): MeshyClient {
  const headers = { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' }
  let nextPollMs = DEFAULT_POLL_MS

  const call = async (path: string, init: RequestInit, what: string): Promise<unknown> => {
    let res: Response
    try {
      res = await fetchFn(`${BASE_URL}${path}`, { ...init, headers, redirect: 'error', signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) })
    } catch (error) {
      throw new MeshyError(`Meshy ${what} did not answer: ${networkReason(error)}`, false)
    }
    const retryAfter = Number(res.headers.get('retry-after'))
    nextPollMs = Number.isFinite(retryAfter) && retryAfter > 0 ? Math.min(retryAfter * 1000, 60_000) : DEFAULT_POLL_MS
    if (!res.ok) throw await failure(res, what)
    return res.json()
  }

  return {
    async createTask(prompt) {
      const body = {
        prompt,
        ai_model: MESHY_MODEL,
        should_texture: false,
        target_polycount: TARGET_POLYCOUNT,
        target_formats: ['glb'],
        moderation: true,
      }
      const raw = (await call('/text-to-3d', { method: 'POST', body: JSON.stringify(body) }, 'create')) as { id?: unknown; result?: unknown }
      const id = typeof raw.id === 'string' ? raw.id : typeof raw.result === 'string' ? raw.result : null
      if (!id) throw new MeshyError('Meshy create answered without a task id', false)
      return id
    },
    async getTask(taskId) {
      return readTask(await call(`/tasks/${encodeURIComponent(taskId)}`, { method: 'GET' }, 'task'))
    },
    async download(url) {
      if (!url.startsWith('https://')) throw new MeshyError('Meshy model URL is not https', true)
      let res: Response
      try {
        res = await fetchFn(url, { signal: AbortSignal.timeout(DOWNLOAD_TIMEOUT_MS) })
      } catch (error) {
        throw new MeshyError(`Meshy model download failed: ${error instanceof Error ? error.message : String(error)}`, false)
      }
      if (!res.ok) throw new MeshyError(`Meshy model download answered ${res.status}`, res.status === 404)
      const declared = Number(res.headers.get('content-length'))
      if (Number.isFinite(declared) && declared > MAX_GLB_BYTES) throw new MeshyError(`Meshy model is too big (${declared} bytes)`, true)
      const bytes = new Uint8Array(await res.arrayBuffer())
      if (bytes.byteLength > MAX_GLB_BYTES) throw new MeshyError(`Meshy model is too big (${bytes.byteLength} bytes)`, true)
      return bytes
    },
    pollDelayMs: () => nextPollMs,
  }
}
