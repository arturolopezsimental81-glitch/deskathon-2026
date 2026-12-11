import { CELL_SIZE_M, computeTransforms, type Footprint, type SceneDoc } from '@zene/scene-core'
import { Group } from 'three'
import { describe, expect, it } from 'vitest'
import { framingFromBox, loadModels, orbitLimits, scaleOverview, startPose, stepWalker, wallSegments, buildSceneGroup, type ViewerAssetSource } from './index.ts'

// Node has no ProgressEvent, which three's loader uses when it reads an embedded data: URI.
globalThis.ProgressEvent ??= class extends Event {} as unknown as typeof ProgressEvent

const footprints = new Map<string, Footprint>([
  ['test/altar', { w: 1, d: 1, height: 1 }],
  ['test/stela', { w: 1, d: 2, height: 2 }],
])

const scene = (): SceneDoc => ({
  version: 2,
  title: 'Templo maya',
  prompt: 'un templo maya',
  grid: { w: 10, d: 8 },
  entrance: { x: 5, z: 0, side: 'n' },
  walls: [{ from: [0, 8], to: [10, 8] }],
  objects: [
    { asset: 'test/altar', x: 4, y: 0, z: 4, rot: 0, scale: 1 },
    { asset: 'test/stela', x: 1, y: 0, z: 1, rot: 90, scale: 1 },
    { asset: 'test/unknown', x: 8, y: 0, z: 5, rot: 0, scale: 1 },
  ],
})

// A one-triangle glTF with an embedded buffer, the format the Deska package ships.
const TRIANGLE_GLTF = JSON.stringify({
  asset: { version: '2.0' },
  scene: 0,
  scenes: [{ nodes: [0] }],
  nodes: [{ mesh: 0, name: 'tri' }],
  meshes: [{ primitives: [{ attributes: { POSITION: 0 } }] }],
  buffers: [{ byteLength: 36, uri: 'data:application/octet-stream;base64,AAAAAAAAAAAAAAAAAACAPwAAAAAAAAAAAAAAAAAAgD8AAAAA' }],
  bufferViews: [{ buffer: 0, byteOffset: 0, byteLength: 36 }],
  accessors: [{ bufferView: 0, componentType: 5126, count: 3, type: 'VEC3', min: [0, 0, 0], max: [1, 1, 0] }],
})

describe('viewer', () => {
  it('RF-VIS-01 walker starts at the entrance cell looking toward the middle of the grid', () => {
    const pose = startPose(scene())
    expect(pose.x).toBeCloseTo(5.5)
    expect(pose.z).toBeCloseTo(0.5)
    // Looking toward +Z means the forward direction (-sin yaw, -cos yaw) has a positive Z.
    expect(-Math.cos(pose.yaw)).toBeGreaterThan(0.9)
  })

  it('RF-VIS-01 walking forward moves along the view direction, and diagonals are not faster', () => {
    const bounds = { width: 10, depth: 8 }
    const pose = { x: 5, z: 4, yaw: 0, pitch: 0 }
    const ahead = stepWalker(pose, { forward: 1, strafe: 0, lookDx: 0, lookDy: 0 }, 1, bounds)
    expect(ahead.z).toBeLessThan(pose.z)
    expect(ahead.x).toBeCloseTo(pose.x)
    const diagonal = stepWalker(pose, { forward: 1, strafe: 1, lookDx: 0, lookDy: 0 }, 1, bounds)
    expect(Math.hypot(diagonal.x - pose.x, diagonal.z - pose.z)).toBeCloseTo(Math.hypot(ahead.x - pose.x, ahead.z - pose.z))
  })

  it('RF-VIS-01 walker stays inside the grid and the pitch stays bounded', () => {
    const bounds = { width: 10, depth: 8 }
    const out = stepWalker({ x: 0.3, z: 0.3, yaw: 0, pitch: 0 }, { forward: 1, strafe: 0, lookDx: 0, lookDy: -100000 }, 5, bounds)
    expect(out.z).toBeGreaterThanOrEqual(0.2)
    expect(Math.abs(out.pitch)).toBeLessThan(Math.PI / 2)
  })

  it('RF-VIS-01 wall segments get the length, center and turn of each wall', () => {
    const [wall] = wallSegments(scene())
    expect(wall?.length).toBeCloseTo(10 * CELL_SIZE_M)
    expect(wall?.cx).toBeCloseTo(5)
    expect(wall?.cz).toBeCloseTo(8)
  })

  it('RF-VIS-01 scene graph puts each object where computeTransforms says, with a placeholder when the model is missing', () => {
    const doc = scene()
    const models = new Map<string, Group>([['test/altar', new Group()]])
    const root = buildSceneGroup(doc, footprints, models)
    const transforms = computeTransforms(doc, footprints)
    for (const t of transforms) {
      const node = root.getObjectByName(`obj_${t.index}_${t.asset}`)
      expect(node?.position.toArray()).toEqual(t.position)
      expect(node?.rotation.y).toBeCloseTo(t.rotationY)
    }
    // The stela has no model: a placeholder box stands in. The unknown asset has no footprint: skipped.
    const stela = root.getObjectByName('obj_1_test/stela')
    expect(stela?.children[0]?.userData['placeholder']).toBe(true)
    expect(root.getObjectByName('obj_2_test/unknown')).toBeUndefined()
    expect(root.getObjectByName('floor')).toBeDefined()
  })

  it('RF-VIS-04 models come only from the AssetSource, once per asset, and missing ones are reported', async () => {
    const asked: string[] = []
    const source: ViewerAssetSource = {
      async get(id) {
        asked.push(id)
        return id === 'test/altar' ? TRIANGLE_GLTF : null
      },
    }
    const { models, missing } = await loadModels(source, ['test/altar', 'test/altar', 'test/stela'])
    expect(asked).toEqual(['test/altar', 'test/stela'])
    expect(models.has('test/altar')).toBe(true)
    expect(missing).toEqual(['test/stela'])
  })

  it('RNF-VIS-04 a model that fails to parse is reported as missing instead of breaking the scene', async () => {
    const source: ViewerAssetSource = { get: async () => 'not a gltf' }
    const { models, missing } = await loadModels(source, ['test/altar'])
    expect(models.size).toBe(0)
    expect(missing).toEqual(['test/altar'])
  })

  it('RF-VIS-01 a whole web.glb is framed from its bounding box: walker inside, overview looking at the middle', () => {
    const framing = framingFromBox([0, -0.1, 0], [10, 2.5, 8])
    expect(framing.width).toBeCloseTo(10)
    expect(framing.depth).toBeCloseTo(8)
    expect(framing.start.x).toBeCloseTo(5)
    expect(framing.start.z).toBeLessThan(8)
    expect(framing.overview.target).toEqual([5, 0, 4])
  })

  it('RF-VIS-03 the overview camera zooms from close up to 1.5 times the start and never goes under the floor', () => {
    const { overview } = framingFromBox([0, 0, 0], [20, 3, 22])
    const start = Math.hypot(...overview.position.map((p, i) => p - (overview.target[i] ?? 0)))
    const limits = orbitLimits(overview)
    expect(limits.minDistance).toBeLessThanOrEqual(2)
    expect(limits.maxDistance).toBeCloseTo(start * 1.5)
    expect(limits.maxPolarAngle).toBeLessThan(Math.PI / 2)
  })

  it('RF-05 scaleOverview brings the overview camera closer along the same line', () => {
    const pose = { position: [10, 8, 12] as [number, number, number], target: [4, 0, 4] as [number, number, number] }
    const near = scaleOverview(pose, 0.5)
    expect(near.target).toEqual([4, 0, 4])
    expect(near.position).toEqual([7, 4, 8])
    expect(scaleOverview(pose, 1)).toEqual(pose)
  })
})
