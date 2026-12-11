// HostAdapter: the one seam between Zene's sandbox-safe code and where it runs.
// The viewer and scene-core never touch `window.deska`, localStorage or downloads; they ask the host.

import type { DeskaApi } from './deska.ts'

export type HostKind = 'web' | 'deska'

/** What an agent action handler returns. The host sends it as is. */
export type ActionResult = Record<string, unknown>

export type ActionHandler = (action: string, input: unknown) => Promise<ActionResult>

/** What a write answers when its handler throws (Deska only accepts these error codes). */
export const FAILED: ActionResult = { ok: false, error: 'failed' }

export interface HostAdapter {
  readonly kind: HostKind
  /** True when nobody can see the page (Deska's hidden connector page). */
  readonly hidden: boolean
  storage: {
    get<T>(key: string): Promise<T | null>
    set(key: string, value: unknown): Promise<void>
  }
  /** Keeps an image the host can hand to an agent. Returns its id, or null when the host cannot. */
  keepImage(image: Blob): Promise<string | null>
  /** Asks the person where to save a file. False when they cancel. */
  saveFile(file: Blob, name: string): Promise<boolean>
  copyText(text: string): Promise<boolean>
  /** Starts answering agent actions. Returns a function that stops. */
  onAgentAction(handler: ActionHandler): () => void
  /** Calls `fn(true)` when somebody can see and use the page, `fn(false)` when not. Returns a function that stops. */
  onActive(fn: (active: boolean) => void): () => void
}

export function deskaHost(deska: DeskaApi): HostAdapter {
  return {
    kind: 'deska',
    get hidden() {
      return deska.place === 'connector'
    },
    storage: {
      async get<T>(key: string) {
        return ((await deska.storage.get(key)) ?? null) as T | null
      },
      async set(key, value) {
        await deska.storage.set(key, value)
      },
    },
    async keepImage(image) {
      return (await deska.files.put(image)).id
    },
    saveFile: (file, name) => deska.files.save(file, name),
    async copyText(text) {
      try {
        return await deska.clipboard.write(text)
      } catch {
        return false
      }
    },
    onAgentAction(handler) {
      return deska.on('agent.action', ({ callId, action, input }) => {
        // Deska waits 30 s for the answer; a throw must still answer, never leave the call hanging.
        handler(action, input)
          .catch(() => FAILED)
          .then((result) => deska.agent.respond(callId, result))
          .catch(() => undefined)
      })
    },
    onActive(fn) {
      return deska.on('visibility', ({ visible, idle }) => fn(visible && !idle))
    },
  }
}

/** The browser outside Deska. Agents do not reach the web app, so it never answers actions. */
export function webHost(): HostAdapter {
  const prefix = 'zene:'
  return {
    kind: 'web',
    hidden: false,
    storage: {
      async get<T>(key: string) {
        try {
          const raw = globalThis.localStorage?.getItem(prefix + key)
          return raw === null || raw === undefined ? null : (JSON.parse(raw) as T)
        } catch {
          return null
        }
      },
      async set(key, value) {
        globalThis.localStorage?.setItem(prefix + key, JSON.stringify(value))
      },
    },
    keepImage: async () => null,
    async saveFile(file, name) {
      const url = URL.createObjectURL(file)
      const a = document.createElement('a')
      a.href = url
      a.download = name
      a.click()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
      return true
    },
    async copyText(text) {
      try {
        await navigator.clipboard.writeText(text)
        return true
      } catch {
        return false
      }
    },
    onAgentAction: () => () => undefined,
    onActive(fn) {
      const update = () => fn(document.visibilityState === 'visible')
      document.addEventListener('visibilitychange', update)
      return () => document.removeEventListener('visibilitychange', update)
    },
  }
}
