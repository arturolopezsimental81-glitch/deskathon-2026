import { describe, expect, it } from 'vitest'
import { applyPatch, type SceneDoc } from './index.ts'

const temple = (): SceneDoc => ({
  version: 1,
  title: 'Templo maya',
  prompt: 'un templo maya con su plaza y un altar',
  grid: { w: 10, d: 10 },
  entrance: { x: 5, z: 0, side: 's' },
  walls: [],
  objects: [
    { asset: 'kenney/altar', x: 1, y: 0, z: 1, rot: 0, scale: 1 },
    { asset: 'kenney/stela', x: 8, y: 0, z: 8, rot: 0, scale: 1 },
    { asset: 'kenney/torch', x: 2, y: 0, z: 7, rot: 0, scale: 1 },
  ],
})

describe('RF-08 applyPatch', () => {
  it('RF-08 "move the altar to the center" changes only the altar and bumps the version', () => {
    const before = temple()
    const r = applyPatch(before, { update: [{ index: 0, changes: { x: 5, z: 5 } }] })
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.value.version).toBe(2)
    expect(r.value.objects[0]).toEqual({ asset: 'kenney/altar', x: 5, y: 0, z: 5, rot: 0, scale: 1 })
    expect(r.value.objects.slice(1)).toEqual(before.objects.slice(1))
    expect(r.value.grid).toEqual(before.grid)
  })

  it('RF-08 does not modify the previous version', () => {
    const before = temple()
    applyPatch(before, { update: [{ index: 0, changes: { x: 5 } }], remove: [2] })
    expect(before).toEqual(temple())
  })

  it('RF-08 adds and removes objects, with indexes that refer to the current version', () => {
    const r = applyPatch(temple(), {
      remove: [1],
      add: [{ asset: 'kenney/tree', x: 0, y: 0, z: 9, rot: 90, scale: 1 }],
    })
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.value.objects.map((o) => o.asset)).toEqual(['kenney/altar', 'kenney/torch', 'kenney/tree'])
  })

  it('RF-08 updates and removes in the same patch using the original indexes', () => {
    const r = applyPatch(temple(), { remove: [0], update: [{ index: 2, changes: { rot: 180 } }] })
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.value.objects).toHaveLength(2)
    expect(r.value.objects[1]).toMatchObject({ asset: 'kenney/torch', rot: 180 })
  })

  it('RF-08 can rename the scene', () => {
    const r = applyPatch(temple(), { title: 'Templo maya de noche' })
    expect(r.ok && r.value.title).toBe('Templo maya de noche')
  })

  it('RF-08 rejects an index that does not exist', () => {
    const r = applyPatch(temple(), { update: [{ index: 7, changes: { x: 1 } }], remove: [9] })
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.errors).toEqual(['update[0].index 7 does not exist', 'remove[0] 9 does not exist'])
  })

  it('RF-08 rejects a change that breaks the contract', () => {
    const r = applyPatch(temple(), { update: [{ index: 0, changes: { rot: 45 as 0 } }] })
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.errors.join(' ')).toContain('rot')
  })

  it('RNF-CORE-01 rejects a patch that goes over 100 objects', () => {
    const add = Array.from({ length: 98 }, () => ({ asset: 'kenney/rock', x: 0, y: 0, z: 0, rot: 0 as const, scale: 1 }))
    const r = applyPatch(temple(), { add })
    expect(r.ok).toBe(false)
  })
})
