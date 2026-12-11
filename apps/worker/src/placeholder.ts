// Stand-ins while the real catalog fills up (import-assets) and while Meshy works:
// - PLACEHOLDER_CATALOG is used only when the `assets` table is empty.
// - withBoxes() puts a box the size of the footprint where an asset cannot be loaded,
//   so a scene is always viewable (the "provisional box" of the architecture).

import { Document } from '@gltf-transform/core'
import { addBox, type AssetSource } from '@zene/scene-assembler'
import { CELL_SIZE_M, type Footprint } from '@zene/scene-core'
import type { CatalogEntry } from './catalog.ts'

export const PLACEHOLDER_CATALOG: CatalogEntry[] = [
  { id: 'box/pyramid_base', tags: ['maya', 'pyramid', 'temple', 'stone'], footprint: { w: 6, d: 6, height: 3 } },
  { id: 'box/temple_top', tags: ['maya', 'temple', 'shrine', 'stone'], footprint: { w: 3, d: 3, height: 2 } },
  { id: 'box/altar', tags: ['maya', 'altar', 'stone'], footprint: { w: 1, d: 1, height: 1 } },
  { id: 'box/stela', tags: ['maya', 'stela', 'stone'], footprint: { w: 1, d: 1, height: 2.5 } },
  { id: 'box/torch', tags: ['torch', 'light', 'fire'], footprint: { w: 1, d: 1, height: 1.5 } },
  { id: 'box/vase', tags: ['vase', 'pottery', 'small'], footprint: { w: 1, d: 1, height: 0.5 } },
  { id: 'box/palm_tree', tags: ['tree', 'palm', 'jungle', 'nature'], footprint: { w: 1, d: 1, height: 4 } },
  { id: 'box/bush', tags: ['bush', 'jungle', 'nature', 'small'], footprint: { w: 1, d: 1, height: 0.8 } },
  { id: 'box/rock', tags: ['rock', 'stone', 'nature'], footprint: { w: 1, d: 1, height: 0.6 } },
  { id: 'box/stone_wall', tags: ['wall', 'stone'], footprint: { w: 2, d: 1, height: 1.5 } },
  { id: 'box/stairs', tags: ['stairs', 'stone'], footprint: { w: 2, d: 2, height: 1 } },
  { id: 'box/bench', tags: ['bench', 'seat', 'stone'], footprint: { w: 2, d: 1, height: 0.5 } },
]

/** A stable, soft color per asset id, so the same kind of box always looks the same. */
function colorOf(id: string): [number, number, number, number] {
  let h = 0
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  const pick = (shift: number) => 0.35 + ((h >>> shift) & 0xff) / 512
  return [pick(0), pick(8), pick(16), 1]
}

/** A box of the footprint, with its origin at the center of its base, like a real asset. */
export function boxAsset(id: string, f: Footprint): Document {
  const doc = new Document()
  doc.createBuffer()
  const size: [number, number, number] = [f.w * CELL_SIZE_M * 0.9, f.height, f.d * CELL_SIZE_M * 0.9]
  doc.createScene('asset').addChild(addBox(doc, id, size, [0, f.height / 2, 0], colorOf(id)))
  return doc
}

/** Wraps a source: an asset that is missing or fails to load becomes a box of its footprint. */
export function withBoxes(source: AssetSource, footprints: ReadonlyMap<string, Footprint>): AssetSource {
  return {
    async load(id) {
      const f = footprints.get(id)
      try {
        const doc = await source.load(id)
        if (doc) return doc
      } catch (error) {
        console.warn(`Asset ${id} did not load, using a box:`, error instanceof Error ? error.message : error)
      }
      return f ? boxAsset(id, f) : null
    },
  }
}
