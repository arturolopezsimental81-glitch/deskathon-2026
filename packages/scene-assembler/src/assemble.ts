// Scene assembler (RF-ASM-01): one SceneDoc becomes three .glb files with the same transforms.
// - web: floor, walls and objects, at real scale, for the walkthrough.
// - ar: objects only, under one root node, scaled to fit on a table and centered.
// - export: like web, with the scene title and readable names, for Godot or Blender.
// No compression extensions (RNF-VIS-03): the Deska panel cannot decode them without WASM.

import { Document, NodeIO, type Node, type Scene } from '@gltf-transform/core'
import { dedup, mergeDocuments, prune, unpartition } from '@gltf-transform/functions'
import { CELL_SIZE_M, computeTransforms, type Footprint, type SceneDoc } from '@zene/scene-core'
import { addBox } from './box.ts'

export type Variant = 'web' | 'ar' | 'export'

/** Where the assembler gets each asset. Each call returns a fresh Document, or null if the id is unknown. */
export interface AssetSource {
  load(assetId: string): Promise<Document | null>
}

/** Largest side of the AR model, in meters. */
export const AR_SIZE_M = 0.6
const FLOOR_THICKNESS_M = 0.1
const WALL_HEIGHT_M = 2.5
const WALL_THICKNESS_M = 0.2
const FLOOR_COLOR: [number, number, number, number] = [0.83, 0.76, 0.6, 1]
const WALL_COLOR: [number, number, number, number] = [0.6, 0.58, 0.55, 1]

const yRotation = (angle: number): [number, number, number, number] => [0, Math.sin(angle / 2), 0, Math.cos(angle / 2)]
const safeName = (s: string) => s.replace(/[^A-Za-z0-9_-]/g, '_')

/** Copies a node tree. Meshes are shared, so repeated assets do not grow the file. */
function cloneTree(doc: Document, node: Node): Node {
  const copy = doc
    .createNode(node.getName())
    .setTranslation(node.getTranslation())
    .setRotation(node.getRotation())
    .setScale(node.getScale())
  const mesh = node.getMesh()
  if (mesh) copy.setMesh(mesh)
  for (const child of node.listChildren()) copy.addChild(cloneTree(doc, child))
  return copy
}

function disposeTree(node: Node): void {
  for (const child of node.listChildren()) disposeTree(child)
  node.dispose()
}

/** Brings an asset into the document once and returns its top nodes, detached, to clone per instance. */
async function loadTemplate(doc: Document, source: AssetSource, assetId: string): Promise<Node[] | null> {
  const asset = await source.load(assetId)
  if (!asset) return null
  const map = mergeDocuments(doc, asset)
  const nodes: Node[] = []
  for (const s of asset.getRoot().listScenes()) {
    const merged = map.get(s) as Scene
    for (const child of merged.listChildren()) {
      merged.removeChild(child)
      nodes.push(child)
    }
    merged.dispose()
  }
  return nodes
}

function addFloorAndWalls(doc: Document, root: Node, scene: SceneDoc): void {
  const w = scene.grid.w * CELL_SIZE_M
  const d = scene.grid.d * CELL_SIZE_M
  root.addChild(addBox(doc, 'floor', [w, FLOOR_THICKNESS_M, d], [w / 2, -FLOOR_THICKNESS_M / 2, d / 2], FLOOR_COLOR))
  scene.walls.forEach((wall, i) => {
    const [x1, z1] = [wall.from[0] * CELL_SIZE_M, wall.from[1] * CELL_SIZE_M]
    const [x2, z2] = [wall.to[0] * CELL_SIZE_M, wall.to[1] * CELL_SIZE_M]
    const length = Math.hypot(x2 - x1, z2 - z1)
    if (length === 0) return
    const box = addBox(doc, `wall_${i}`, [length, WALL_HEIGHT_M, WALL_THICKNESS_M], [0, WALL_HEIGHT_M / 2, 0], WALL_COLOR)
    // The box runs along +X; turn it to point from `from` to `to`.
    box.setTranslation([(x1 + x2) / 2, 0, (z1 + z2) / 2]).setRotation(yRotation(-Math.atan2(z2 - z1, x2 - x1)))
    root.addChild(box)
  })
}

export async function assembleScene(
  scene: SceneDoc,
  footprints: ReadonlyMap<string, Footprint>,
  source: AssetSource,
  variant: Variant,
): Promise<{ document: Document; missing: string[] }> {
  const doc = new Document()
  doc.createBuffer()
  const out = doc.createScene(variant === 'export' ? scene.title : 'scene')
  const root = doc.createNode(variant === 'export' ? safeName(scene.title) : 'root')
  out.addChild(root)
  // Without a default scene some viewers (Blender, Godot, online checkers) show nothing.
  doc.getRoot().setDefaultScene(out)
  // export (RF-ASM-02): structure and objects in their own groups, easy to pick in Blender or Godot.
  const structure = variant === 'export' ? doc.createNode('structure') : root
  const objects = variant === 'export' ? doc.createNode('objects') : root
  if (variant === 'export') root.addChild(structure).addChild(objects)
  if (variant !== 'ar') addFloorAndWalls(doc, structure, scene)

  const missing = new Set(scene.objects.map((o) => o.asset).filter((id) => !footprints.has(id)))
  const templates = new Map<string, Node[]>()
  for (const t of computeTransforms(scene, footprints)) {
    if (!templates.has(t.asset)) {
      const loaded = await loadTemplate(doc, source, t.asset)
      if (!loaded) missing.add(t.asset)
      templates.set(t.asset, loaded ?? [])
    }
    const template = templates.get(t.asset) ?? []
    if (template.length === 0) continue
    const node = doc
      .createNode(`obj_${t.index}_${safeName(t.asset)}`)
      .setTranslation(t.position)
      .setRotation(yRotation(t.rotationY))
      .setScale([t.scale, t.scale, t.scale])
    for (const part of template) node.addChild(cloneTree(doc, part))
    objects.addChild(node)
  }
  for (const nodes of templates.values()) nodes.forEach(disposeTree)

  // Godot's importer turns a mesh node named `*-col` into the mesh plus its collision, so the
  // exported scene can be walked without going through floors, walls or objects.
  if (variant === 'export') {
    for (const n of doc.getRoot().listNodes()) if (n.getMesh() && !n.getName().endsWith('-col')) n.setName(`${n.getName()}-col`)
  }

  if (variant === 'ar') {
    const k = AR_SIZE_M / (Math.max(scene.grid.w, scene.grid.d) * CELL_SIZE_M)
    root.setScale([k, k, k]).setTranslation([(-scene.grid.w * CELL_SIZE_M * k) / 2, 0, (-scene.grid.d * CELL_SIZE_M * k) / 2])
  }

  // dedup: assets of one kit each bring the same texture and materials; keep one copy.
  await doc.transform(dedup(), prune(), unpartition())
  return { document: doc, missing: [...missing] }
}

/** Builds the three variants as .glb bytes. `missing` lists assets that could not be placed. */
export async function buildGlbs(
  scene: SceneDoc,
  footprints: ReadonlyMap<string, Footprint>,
  source: AssetSource,
): Promise<{ web: Uint8Array; ar: Uint8Array; export: Uint8Array; missing: string[] }> {
  const io = new NodeIO()
  const web = await assembleScene(scene, footprints, source, 'web')
  const ar = await assembleScene(scene, footprints, source, 'ar')
  const exp = await assembleScene(scene, footprints, source, 'export')
  return {
    web: await io.writeBinary(web.document),
    ar: await io.writeBinary(ar.document),
    export: await io.writeBinary(exp.document),
    missing: web.missing,
  }
}

/** Storage paths of a version (RF-ASM-03). A new version never overwrites an old one. */
export function versionPaths(sceneId: string, version: number): { web: string; ar: string; export: string } {
  const base = `scenes/${sceneId}/v${version}`
  return { web: `${base}/web.glb`, ar: `${base}/ar.glb`, export: `${base}/export.glb` }
}
