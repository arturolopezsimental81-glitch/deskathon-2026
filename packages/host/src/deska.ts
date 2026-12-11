// The part of `window.deska` (Deska panel SDK 8) that Zene uses, typed from the docs:
// https://deska.dev/docs/panel-sdk and https://deska.dev/docs/panel-mcp
// Deska injects the global through <script src="/__deska/sdk.js">; nothing here imports it.

export type DeskaPlace = 'panel' | 'extras' | 'connector' | null

export interface DeskaInit {
  panel: { id: string; name: string; version: string; dev: boolean }
  place: DeskaPlace
  theme: { mode: 'dark' | 'light'; tokens: Record<string, string> }
  locale: string
  /** Permissions on for this panel on this computer. */
  permissions: string[]
  /** Permissions the person turned off or declined. */
  declined: string[]
}

export interface DeskaActionCall {
  callId: string
  action: string
  input: unknown
}

export interface DeskaEvents {
  'agent.action': DeskaActionCall
  visibility: { visible: boolean; idle: boolean }
  storage: { key: string; value?: unknown; large?: boolean }
}

export interface DeskaApi {
  ready(): Promise<DeskaInit>
  readonly place: DeskaPlace
  readonly visible: boolean
  on<K extends keyof DeskaEvents>(name: K, fn: (payload: DeskaEvents[K]) => void): () => void
  storage: {
    get(key: string): Promise<unknown>
    set(key: string, value: unknown): Promise<true>
    remove(key: string): Promise<true>
    keys(): Promise<string[]>
  }
  files: {
    put(file: Blob | ArrayBuffer | ArrayBufferView): Promise<{ id: string; type: string; size: number; createdAt: number }>
    get(id: string): Promise<Blob | null>
    save(file: Blob, name?: string): Promise<boolean>
  }
  clipboard: { write(text: string): Promise<true> }
  agent: { respond(callId: string, result: unknown): Promise<true> }
}

/** The SDK global, or null outside Deska (tests, the web app). */
export function getDeska(): DeskaApi | null {
  const g = globalThis as { deska?: DeskaApi }
  return g.deska ?? null
}
