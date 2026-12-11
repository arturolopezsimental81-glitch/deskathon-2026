// Tiny router: four screens, no router library. Paths match the links the API hands out.

export type Route =
  | { name: 'home' }
  | { name: 'editor'; id: string; key: string }
  | { name: 'public'; slug: string }
  | { name: 'ar'; slug: string }
  | { name: 'not_found' }

const SEGMENT = /^[A-Za-z0-9_-]{1,64}$/

export function parseRoute(pathname: string, search: string): Route {
  const parts = pathname.split('/').filter(Boolean)
  if (parts.length === 0) return { name: 'home' }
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
