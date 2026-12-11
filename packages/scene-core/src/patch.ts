// Scene patch for editing by conversation (RF-08): the agent sends only what changes, and the rest of
// the scene stays exactly as it was. Sandbox-safe, like the rest of scene-core.

import { parseSceneDoc, type ParseResult, type SceneDoc, type SceneObject } from './scene-doc.ts'

export interface ScenePatch {
  /** New title, if the edit renames the scene. */
  title?: string
  /** Changes to existing objects. `index` refers to the current version. */
  update?: { index: number; changes: Partial<SceneObject> }[]
  /** Indexes of the current version to remove. */
  remove?: number[]
  /** New objects, appended at the end. */
  add?: SceneObject[]
}

/**
 * Applies a patch to a copy of the scene and bumps the version. Updates and removals use the indexes
 * of the current version; additions go at the end. The result is checked against the contract.
 */
export function applyPatch(doc: SceneDoc, patch: ScenePatch): ParseResult<SceneDoc> {
  const errors: string[] = []
  const count = doc.objects.length
  const exists = (i: number) => Number.isInteger(i) && i >= 0 && i < count

  const objects: (SceneObject | null)[] = doc.objects.map((o) => ({ ...o }))
  ;(patch.update ?? []).forEach((u, n) => {
    if (!exists(u.index)) {
      errors.push(`update[${n}].index ${u.index} does not exist`)
      return
    }
    objects[u.index] = { ...(objects[u.index] as SceneObject), ...u.changes }
  })
  ;(patch.remove ?? []).forEach((i, n) => {
    if (!exists(i)) errors.push(`remove[${n}] ${i} does not exist`)
    else objects[i] = null
  })
  if (errors.length > 0) return { ok: false, errors }

  const next = {
    ...doc,
    version: doc.version + 1,
    title: patch.title ?? doc.title,
    walls: doc.walls.map((w) => ({ from: [...w.from], to: [...w.to] })),
    objects: [...objects.filter((o): o is SceneObject => o !== null), ...(patch.add ?? []).map((o) => ({ ...o }))],
  }
  return parseSceneDoc(next)
}
