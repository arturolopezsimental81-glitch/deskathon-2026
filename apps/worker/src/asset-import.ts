// RF-CAT-01 and RF-CAT-02: turn a library .glb into a catalog row.
// The assembler places every asset by the center of its base and works in meters, so each
// model is scaled from Kenney's tile units to meters, moved to have its origin there, and its
// footprint is measured in grid cells.

import { type Document, getBounds } from '@gltf-transform/core'
import { CELL_SIZE_M, type Footprint } from '@zene/scene-core'

/**
 * Below this many meters a side still fits in one cell less. 0.15 keeps a 2.1 m step at
 * 2 cells, so it sits flush against the pyramid (René's measure, 10 Dec).
 */
const CELL_SLACK_M = 0.15
const MIN_HEIGHT_M = 0.01

export interface Measured {
  footprint: Footprint
  triCount: number
}

export interface SelectionEntry {
  /** Pack folder name, for example `castle-kit`. */
  pack: string
  /** File name without extension, for example `tower-square`. */
  file: string
  /** Catalog id. Defaults to `kenney/<file with _ instead of ->`. */
  id?: string
  tags: string[]
  category?: string
}

export interface AssetRow {
  id: string
  pack: string
  name: string
  tags: string[]
  category: string | null
  footprint_w: number
  footprint_d: number
  height_m: number
  tri_count: number
  glb_path: string
  thumb_path: string | null
  license: string
  source_url: string | null
  origin: 'library'
}

const round3 = (n: number) => Math.round(n * 1000) / 1000

/**
 * Moves every root of the default scene under one node scaled by `scale`, so the model is in
 * meters and its origin ends at the center of its base. Mutates `doc` on purpose: it is a
 * fresh copy read from disk.
 */
export function centerOnBase(doc: Document, scale = 1): void {
  const scene = doc.getRoot().getDefaultScene() ?? doc.getRoot().listScenes()[0]
  if (!scene) throw new Error('The model has no scene')
  const { min, max } = getBounds(scene)
  if (!min.every(Number.isFinite) || !max.every(Number.isFinite)) throw new Error('The model has no geometry')
  const pivot = doc
    .createNode('base')
    .setScale([scale, scale, scale])
    .setTranslation([(-scale * (min[0] + max[0])) / 2, -scale * min[1], (-scale * (min[2] + max[2])) / 2])
  for (const child of scene.listChildren()) {
    scene.removeChild(child)
    pivot.addChild(child)
  }
  scene.addChild(pivot)
}

/** sRGB hex like `#d9c9a3` to the linear RGBA that glTF base colors use. */
export function linearColor(hex: string): [number, number, number, number] {
  const m = /^#([0-9a-f]{6})$/i.exec(hex)
  if (!m) throw new Error(`Not a #rrggbb color: ${hex}`)
  const channel = (i: number) => {
    const c = parseInt(m[1]!.slice(i, i + 2), 16) / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  }
  return [channel(0), channel(2), channel(4), 1]
}

/**
 * Material fixes: a metallic material with no texture renders almost black under real light
 * (all of nature-kit), so it goes to 0. `palette` recolors materials by name and keeps alpha.
 */
export function fixMaterials(doc: Document, palette: Readonly<Record<string, string>> = {}): void {
  for (const mat of doc.getRoot().listMaterials()) {
    if (mat.getMetallicFactor() > 0 && !mat.getMetallicRoughnessTexture()) mat.setMetallicFactor(0)
    const hex = palette[mat.getName()]
    if (hex) {
      const [r, g, b] = linearColor(hex)
      mat.setBaseColorFactor([r, g, b, mat.getBaseColorFactor()[3]])
    }
  }
}

export interface PaletteRule {
  pack: string
  /** Matched against the file name without extension. */
  file: RegExp
  palette: Readonly<Record<string, string>>
}

/** The pack palette, with the rules that match this file applied on top, in order. */
export function paletteFor(
  pack: string,
  file: string,
  base: Readonly<Record<string, Readonly<Record<string, string>>>>,
  rules: readonly PaletteRule[],
): Record<string, string> {
  return rules.filter((r) => r.pack === pack && r.file.test(file)).reduce((acc, r) => ({ ...acc, ...r.palette }), { ...base[pack] })
}

/** Cells a side covers: 0.98 m is one cell, 1.2 m is two. */
export function cellsFor(sizeM: number): number {
  return Math.max(1, Math.ceil((sizeM - CELL_SLACK_M) / CELL_SIZE_M))
}

/** Footprint in cells, height in meters and triangles of a model already centered. */
export function measure(doc: Document): Measured {
  const scene = doc.getRoot().getDefaultScene() ?? doc.getRoot().listScenes()[0]
  if (!scene) throw new Error('The model has no scene')
  const { min, max } = getBounds(scene)
  let triCount = 0
  for (const mesh of doc.getRoot().listMeshes()) {
    for (const prim of mesh.listPrimitives()) {
      const count = prim.getIndices()?.getCount() ?? prim.getAttribute('POSITION')?.getCount() ?? 0
      triCount += Math.floor(count / 3)
    }
  }
  return {
    footprint: {
      w: cellsFor(max[0] - min[0]),
      d: cellsFor(max[2] - min[2]),
      height: Math.max(MIN_HEIGHT_M, round3(max[1] - min[1])),
    },
    triCount,
  }
}

export function idFor(entry: SelectionEntry): string {
  return entry.id ?? `kenney/${entry.file.replaceAll('-', '_')}`
}

export function rowFor(
  entry: SelectionEntry,
  measured: Measured,
  paths: { glb: string; thumb: string | null },
  source: { license: string; url: string | null },
): AssetRow {
  return {
    id: idFor(entry),
    pack: entry.pack,
    name: entry.file,
    tags: [...new Set(entry.tags.map((t) => t.trim().toLowerCase()).filter(Boolean))].sort(),
    category: entry.category ?? null,
    footprint_w: measured.footprint.w,
    footprint_d: measured.footprint.d,
    height_m: measured.footprint.height,
    tri_count: measured.triCount,
    glb_path: paths.glb,
    thumb_path: paths.thumb,
    license: source.license,
    source_url: source.url,
    origin: 'library',
  }
}

/** Ids must be unique across packs: two `rock` files would point to the same row. */
export function duplicateIds(entries: readonly SelectionEntry[]): string[] {
  const seen = new Set<string>()
  const dup = new Set<string>()
  for (const e of entries) {
    const id = idFor(e)
    if (seen.has(id)) dup.add(id)
    seen.add(id)
  }
  return [...dup].sort()
}
