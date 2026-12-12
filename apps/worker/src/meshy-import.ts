// RF-MSH-02: turns a Meshy .glb into a catalog asset, the same way import-assets does with Kenney:
// meters, origin at the center of its base, and here also scaled to fit the footprint the planner
// gave and painted with one flat color, so it looks like the rest of the catalog.

import { type Document, getBounds, NodeIO } from '@gltf-transform/core'
import { CELL_SIZE_M, type Footprint } from '@zene/scene-core'
import { centerOnBase, linearColor, measure } from './asset-import.ts'

/** Keeps a small gap to the neighbors, like the boxes do. */
const FILL = 0.92

/** One scale for all three axes, so the model keeps its proportions and fits the footprint. */
export function fitScale(size: readonly [number, number, number], target: Footprint): number {
  const [sx, sy, sz] = size
  if (!(sx > 0 && sy > 0 && sz > 0)) throw new Error('The model has no volume')
  return Math.min((target.w * CELL_SIZE_M * FILL) / sx, target.height / sy, (target.d * CELL_SIZE_M * FILL) / sz)
}

/** One flat, non-metallic color on every primitive. Textures are dropped (the mesh has none to use). */
export function paint(doc: Document, hex: string): void {
  const material = doc.createMaterial('meshy').setBaseColorFactor(linearColor(hex)).setMetallicFactor(0).setRoughnessFactor(0.85)
  for (const mesh of doc.getRoot().listMeshes()) {
    for (const prim of mesh.listPrimitives()) prim.setMaterial(material)
  }
  for (const old of doc.getRoot().listMaterials()) if (old !== material) old.dispose()
  for (const texture of doc.getRoot().listTextures()) texture.dispose()
}

export interface ImportedPiece {
  bytes: Uint8Array
  triCount: number
  heightM: number
}

export async function importMeshyGlb(raw: Uint8Array, target: Footprint, color: string): Promise<ImportedPiece> {
  const io = new NodeIO()
  const doc = await io.readBinary(raw)
  const scene = doc.getRoot().getDefaultScene() ?? doc.getRoot().listScenes()[0]
  if (!scene) throw new Error('The model has no scene')
  doc.getRoot().setDefaultScene(scene)
  const { min, max } = getBounds(scene)
  const size: [number, number, number] = [max[0] - min[0], max[1] - min[1], max[2] - min[2]]
  centerOnBase(doc, fitScale(size, target))
  paint(doc, color)
  const measured = measure(doc)
  return { bytes: await io.writeBinary(doc), triCount: measured.triCount, heightM: measured.footprint.height }
}
