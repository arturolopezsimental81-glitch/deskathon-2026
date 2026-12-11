import { describe, expect, it } from 'vitest'
import { CELL_SIZE_M, computeTransforms, footprintInCells, type Footprint, type SceneDoc } from './index.ts'

const footprints = new Map<string, Footprint>([
  ['kenney/altar', { w: 1, d: 1, height: 1 }],
  ['kenney/stela', { w: 1, d: 2, height: 2 }],
  ['kenney/bench', { w: 3, d: 1, height: 0.5 }],
])

const scene = (objects: SceneDoc['objects']): SceneDoc => ({
  version: 1,
  title: 'Templo maya',
  prompt: 'un templo maya con su plaza y un altar',
  grid: { w: 8, d: 8 },
  entrance: { x: 4, z: 0, side: 's' },
  walls: [],
  objects,
})

describe('RF-CORE-02 computeTransforms', () => {
  it('RF-CORE-02 places the object at the center of its footprint, in meters', () => {
    const [t] = computeTransforms(scene([{ asset: 'kenney/stela', x: 2, y: 0, z: 5, rot: 0, scale: 1 }]), footprints)
    expect(t?.position).toEqual([2.5 * CELL_SIZE_M, 0, 6 * CELL_SIZE_M])
    expect(t?.rotationY).toBe(0)
    expect(t?.scale).toBe(1)
    expect(t?.cells).toEqual({ x0: 2, z0: 5, x1: 3, z1: 7 })
  })

  it('RF-CORE-02 at 90 degrees swaps width and depth and rotates in radians', () => {
    const [t] = computeTransforms(scene([{ asset: 'kenney/stela', x: 2, y: 0, z: 5, rot: 90, scale: 1 }]), footprints)
    expect(t?.cells).toEqual({ x0: 2, z0: 5, x1: 4, z1: 6 })
    expect(t?.position).toEqual([3 * CELL_SIZE_M, 0, 5.5 * CELL_SIZE_M])
    expect(t?.rotationY).toBeCloseTo(Math.PI / 2)
  })

  it('RF-CORE-02 at 270 degrees rotates in radians with the same footprint as at 90', () => {
    const [t] = computeTransforms(scene([{ asset: 'kenney/bench', x: 0, y: 0, z: 0, rot: 270, scale: 1 }]), footprints)
    expect(t?.cells).toEqual({ x0: 0, z0: 0, x1: 1, z1: 3 })
    expect(t?.rotationY).toBeCloseTo((3 * Math.PI) / 2)
  })

  it('RF-CORE-02 a stacked object keeps its height and its center in plan', () => {
    const doc = scene([
      { asset: 'kenney/altar', x: 3, y: 0, z: 4, rot: 0, scale: 1 },
      { asset: 'kenney/altar', x: 3, y: 1, z: 4, rot: 0, scale: 1 },
    ])
    const [below, above] = computeTransforms(doc, footprints)
    expect(above?.position).toEqual([3.5 * CELL_SIZE_M, 1, 4.5 * CELL_SIZE_M])
    expect(above?.position[0]).toBe(below?.position[0])
    expect(above?.position[2]).toBe(below?.position[2])
  })

  it('RF-CORE-02 with scale rounds the footprint up to whole cells and centers the object', () => {
    const [t] = computeTransforms(scene([{ asset: 'kenney/altar', x: 1, y: 0, z: 1, rot: 0, scale: 1.5 }]), footprints)
    expect(t?.cells).toEqual({ x0: 1, z0: 1, x1: 3, z1: 3 })
    expect(t?.position).toEqual([2 * CELL_SIZE_M, 0, 2 * CELL_SIZE_M])
    expect(t?.scale).toBe(1.5)
  })

  it('RF-CORE-02 skips assets missing from the catalog and keeps the index of the rest', () => {
    const doc = scene([
      { asset: 'kenney/missing', x: 0, y: 0, z: 0, rot: 0, scale: 1 },
      { asset: 'kenney/altar', x: 3, y: 0, z: 4, rot: 0, scale: 1 },
    ])
    const ts = computeTransforms(doc, footprints)
    expect(ts).toHaveLength(1)
    expect(ts[0]?.index).toBe(1)
    expect(ts[0]?.asset).toBe('kenney/altar')
  })

  it('RF-CORE-02 footprintInCells never returns less than one cell', () => {
    const o = { asset: 'kenney/altar', x: 0, y: 0, z: 0, rot: 0, scale: 0.25 } as const
    expect(footprintInCells(o, { w: 1, d: 1, height: 1 })).toEqual({ w: 1, d: 1 })
  })
})
