// What the panel keeps and how it answers each agent action. No DOM here: drawing and QR come in
// as functions, so the handlers run in tests and in the hidden page alike.

import { parseSceneDoc, validateScene, type Footprint, type SceneDoc } from '@zene/scene-core'
import type { ActionResult, HostAdapter } from '@zene/host'
import { MAX_ISSUES, SCENE_ID_MAX, SHARE_URL_MAX, VIEWS, type View } from './actions.ts'

export interface SavedScene {
  id: string
  share_url: string
  doc: SceneDoc
  saved_at: string
}

interface Index {
  latest: string | null
  ids: string[]
}

/** How many scenes the panel keeps; the oldest goes first. */
export const MAX_SCENES = 50
const INDEX_KEY = 'index'
const sceneKey = (id: string) => `scene:${id}`
// Deska's rule for a write's revision, which is how create_scene hands back the id.
const ID_PATTERN = /^[A-Za-z0-9._-]{1,64}$/

export interface PanelDeps {
  storage: HostAdapter['storage']
  footprints: ReadonlyMap<string, Footprint>
  keepImage: HostAdapter['keepImage']
  picture(doc: SceneDoc, view: View): Promise<Blob>
  qr(url: string): Promise<Blob>
  /** Called after a scene is saved, so the visible panel redraws. */
  onSaved?(scene: SavedScene): void
  now?(): Date
  newId?(): string
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

function newLocalId(): string {
  return `local-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
}

/** Walls arrive flat from the action ({x1, z1, x2, z2}); the SceneDoc keeps {from, to}. */
function wallsFromInput(walls: unknown): unknown {
  if (!Array.isArray(walls)) return walls
  return walls.map((w) => (isRecord(w) && 'x1' in w ? { from: [w['x1'], w['z1']], to: [w['x2'], w['z2']] } : w))
}

function docFromInput(input: Record<string, unknown>, base?: SceneDoc): ReturnType<typeof parseSceneDoc> {
  const pick = <K extends keyof SceneDoc>(key: K, fallback: unknown) => (input[key] === undefined ? fallback : input[key])
  return parseSceneDoc({
    version: pick('version', base?.version ?? 1),
    title: pick('title', base?.title),
    prompt: pick('prompt', base?.prompt),
    grid: pick('grid', base?.grid),
    entrance: pick('entrance', base?.entrance),
    walls: input['walls'] === undefined ? base?.walls : wallsFromInput(input['walls']),
    objects: pick('objects', base?.objects),
  })
}

const shareUrlOk = (v: unknown): v is string => typeof v === 'string' && v.length <= SHARE_URL_MAX && v.startsWith('https://')

export function createPanel(deps: PanelDeps) {
  const { storage } = deps
  const now = deps.now ?? (() => new Date())

  async function readIndex(): Promise<Index> {
    return (await storage.get<Index>(INDEX_KEY)) ?? { latest: null, ids: [] }
  }

  async function load(id?: unknown): Promise<SavedScene | null> {
    if (id !== undefined && (typeof id !== 'string' || id.length > SCENE_ID_MAX)) return null
    const target = id ?? (await readIndex()).latest
    return target ? storage.get<SavedScene>(sceneKey(target)) : null
  }

  async function save(scene: SavedScene): Promise<void> {
    await storage.set(sceneKey(scene.id), scene)
    const index = await readIndex()
    const ids = [scene.id, ...index.ids.filter((x) => x !== scene.id)]
    // The oldest scenes leave the index; their entries stay until overwritten (storage has 50 MB).
    await storage.set(INDEX_KEY, { latest: scene.id, ids: ids.slice(0, MAX_SCENES) } satisfies Index)
    deps.onSaved?.(scene)
  }

  async function createScene(input: Record<string, unknown>): Promise<ActionResult> {
    const id = input['scene_id'] ?? (deps.newId ?? newLocalId)()
    if (typeof id !== 'string' || !ID_PATTERN.test(id)) return { ok: false, error: 'invalid' }
    if (!shareUrlOk(input['share_url'])) return { ok: false, error: 'invalid' }
    const parsed = docFromInput(input)
    if (!parsed.ok) return { ok: false, error: 'invalid' }
    await save({ id, share_url: input['share_url'], doc: parsed.value, saved_at: now().toISOString() })
    return { ok: true, revision: id }
  }

  async function editScene(input: Record<string, unknown>): Promise<ActionResult> {
    const saved = await load(input['scene_id'])
    if (!saved) return { ok: false, error: 'not_found' }
    if (typeof input['version'] !== 'number' || input['version'] <= saved.doc.version) return { ok: false, error: 'conflict' }
    if (input['share_url'] !== undefined && !shareUrlOk(input['share_url'])) return { ok: false, error: 'invalid' }
    const parsed = docFromInput(input, saved.doc)
    if (!parsed.ok) return { ok: false, error: 'invalid' }
    const shareUrl = (input['share_url'] as string | undefined) ?? saved.share_url
    await save({ id: saved.id, share_url: shareUrl, doc: parsed.value, saved_at: now().toISOString() })
    return { ok: true, revision: String(parsed.value.version) }
  }

  async function getScene(input: Record<string, unknown>): Promise<ActionResult> {
    const saved = await load(input['scene_id'])
    if (!saved) return { error: 'not_found' }
    const { doc } = saved
    const issues = validateScene(doc, deps.footprints)
      .slice(0, MAX_ISSUES)
      .map((i) => ({ type: i.type, objects: i.objects.join(','), message: i.message.slice(0, 300) }))
    return {
      scene_id: saved.id,
      version: doc.version,
      title: doc.title,
      prompt: doc.prompt,
      share_url: saved.share_url,
      grid: doc.grid,
      objects: doc.objects,
      issues,
    }
  }

  async function getScreenshot(input: Record<string, unknown>): Promise<ActionResult> {
    const view = input['view'] ?? 'overview'
    if (!(VIEWS as readonly unknown[]).includes(view)) return { error: 'invalid' }
    const saved = await load(input['scene_id'])
    if (!saved) return { error: 'not_found' }
    const image = await deps.keepImage(await deps.picture(saved.doc, view as View))
    return image ? { image } : { error: 'failed' }
  }

  async function getShareLink(input: Record<string, unknown>): Promise<ActionResult> {
    const saved = await load(input['scene_id'])
    if (!saved) return { error: 'not_found' }
    const qr = await deps.keepImage(await deps.qr(saved.share_url))
    return qr ? { url: saved.share_url, qr } : { url: saved.share_url }
  }

  const handlers: Record<string, (input: Record<string, unknown>) => Promise<ActionResult>> = {
    create_scene: createScene,
    edit_scene: editScene,
    get_scene: getScene,
    get_screenshot: getScreenshot,
    get_share_link: getShareLink,
  }

  return {
    load,
    /** Answers one agent action. Unknown actions and bad input answer invalid, never throw. */
    async handle(action: string, input: unknown): Promise<ActionResult> {
      const handler = handlers[action]
      if (!handler) return { ok: false, error: 'invalid' }
      return handler(isRecord(input) ? input : {})
    },
  }
}

export type Panel = ReturnType<typeof createPanel>
