// Tiny router: five screens, no router library. Paths match the links the API hands out.
// `/` is the landing (presentation) and `/crear` the creator, where a scene is asked for.

export type Route =
  | { name: 'landing' }
  | { name: 'create'; prompt: string }
  | { name: 'editor'; id: string; key: string }
  | { name: 'public'; slug: string }
  | { name: 'ar'; slug: string }
  | { name: 'not_found' }

const SEGMENT = /^[A-Za-z0-9_-]{1,64}$/
/** Same limit as the request box: a longer `?prompt=` is cut, never sent as is. */
export const PROMPT_MAX_LENGTH = 500
export const CREATE_PATH = '/crear'

export function parseRoute(pathname: string, search: string): Route {
  const parts = pathname.split('/').filter(Boolean)
  if (parts.length === 0) return { name: 'landing' }
  if (parts.length === 1 && parts[0] === 'crear') {
    return { name: 'create', prompt: (new URLSearchParams(search).get('prompt') ?? '').slice(0, PROMPT_MAX_LENGTH) }
  }
  const [head, value] = parts
  if (parts.length !== 2 || !value || !SEGMENT.test(value)) return { name: 'not_found' }
  if (head === 'c') return { name: 'editor', id: value, key: new URLSearchParams(search).get('key') ?? '' }
  if (head === 's') return { name: 'public', slug: value }
  if (head === 'ar') return { name: 'ar', slug: value }
  return { name: 'not_found' }
}

/** Path of the editor without its key, for display. The key only lives in the address bar. */
export function editorPath(id: string, key: string): string {
  return `/c/${encodeURIComponent(id)}?key=${encodeURIComponent(key)}`
}

/** The creator with the box already written (not sent): `/crear?prompt=…`, or `/crear` when empty. */
export function createPath(prompt: string): string {
  const text = prompt.trim().slice(0, PROMPT_MAX_LENGTH)
  return text ? `${CREATE_PATH}?${new URLSearchParams({ prompt: text }).toString()}` : CREATE_PATH
}
