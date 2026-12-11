// Builds the three.js graph of a SceneDoc: floor, walls and one node per object.
// Positions come from scene-core's computeTransforms, the same code the assembler uses,
// so the walkthrough and the .glb files agree.

import { BoxGeometry, Color, Group, Mesh, MeshStandardMaterial } from 'three'
import { CELL_SIZE_M, computeTransforms, type Footprint, type SceneDoc } from '@zene/scene-core'
import { FLOOR_THICKNESS_M, WALL_HEIGHT_M, WALL_THICKNESS_M, wallSegments } from './layout.ts'

const FLOOR_COLOR = new Color(0.83, 0.76, 0.6)
const WALL_COLOR = new Color(0.6, 0.58, 0.55)
const PLACEHOLDER_COLOR = new Color(0.55, 0.62, 0.8)

function box(name: string, size: [number, number, number], at: [number, number, number], color: Color): Mesh {
  const mesh = new Mesh(new BoxGeometry(...size), new MeshStandardMaterial({ color }))
  mesh.name = name
  mesh.position.set(...at)
  return mesh
}

/**
 * @param models Parsed models by catalog id. An asset with no model gets a labeled
 *   placeholder box of its footprint size, never an empty hole.
 */
export function buildSceneGroup(
  doc: SceneDoc,
  footprints: ReadonlyMap<string, Footprint>,
  models: ReadonlyMap<string, Group>,
): Group {
  const root = new Group()
  root.name = 'scene'
  const w = doc.grid.w * CELL_SIZE_M
  const d = doc.grid.d * CELL_SIZE_M
  root.add(box('floor', [w, FLOOR_THICKNESS_M, d], [w / 2, -FLOOR_THICKNESS_M / 2, d / 2], FLOOR_COLOR))

  wallSegments(doc).forEach((s, i) => {
    const wall = box(`wall_${i}`, [s.length, WALL_HEIGHT_M, WALL_THICKNESS_M], [s.cx, WALL_HEIGHT_M / 2, s.cz], WALL_COLOR)
    wall.rotation.y = s.rotationY
    root.add(wall)
  })

  for (const t of computeTransforms(doc, footprints)) {
    const node = new Group()
    node.name = `obj_${t.index}_${t.asset}`
    node.position.set(...t.position)
    node.rotation.y = t.rotationY
    node.scale.setScalar(t.scale)
    const model = models.get(t.asset)
    if (model) {
      node.add(model.clone(true))
    } else {
      const f = footprints.get(t.asset)
      const h = f?.height ?? 1
      const placeholder = box(`placeholder_${t.asset}`, [f?.w ?? 1, h, f?.d ?? 1], [0, h / 2, 0], PLACEHOLDER_COLOR)
      placeholder.userData['placeholder'] = true
      node.add(placeholder)
    }
    root.add(node)
  }
  return root
}
