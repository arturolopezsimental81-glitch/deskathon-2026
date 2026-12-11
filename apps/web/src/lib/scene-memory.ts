// What the editor knows about a scene that GET /scenes/:id/* does not return: its public slug and the
// first request. Kept per tab in sessionStorage. Without it the editor still works, but cannot show the
// share link (the API has no "scene by id" route yet).

export interface SceneMemory {
  slug: string
  prompt: string
}

const keyFor = (id: string) => `zene:scene:${id}`

export function rememberScene(id: string, memory: SceneMemory): void {
  try {
    sessionStorage.setItem(keyFor(id), JSON.stringify(memory))
  } catch {
    // Private mode or blocked storage: the editor degrades, nothing breaks.
  }
}

export function recallScene(id: string): SceneMemory | null {
  try {
    const raw = sessionStorage.getItem(keyFor(id))
    if (!raw) return null
    const v = JSON.parse(raw) as Partial<SceneMemory>
    return typeof v.slug === 'string' && typeof v.prompt === 'string' ? { slug: v.slug, prompt: v.prompt } : null
  } catch {
    return null
  }
}
