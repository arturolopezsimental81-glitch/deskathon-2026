import { describe, expect, it } from 'vitest'
import { parseSceneDoc, validateScene, type Footprint, type SceneDoc } from './index.ts'

const footprints = new Map<string, Footprint>([
  ['kenney/altar', { w: 1, d: 1, height: 1 }],
  ['kenney/stela', { w: 1, d: 2, height: 2 }],
  ['kenney/vase', { w: 1, d: 1, height: 0.5 }],
])

const base = (): SceneDoc => ({
  version: 1,
  title: 'Templo maya',
  prompt: 'un templo maya con su plaza y un altar',
  grid: { w: 8, d: 8 },
  entrance: { x: 4, z: 0, side: 's' },
  walls: [],
  objects: [{ asset: 'kenney/altar', x: 3, y: 0, z: 4, rot: 0, scale: 1 }],
})

describe('RF-CORE-01 parseSceneDoc', () => {
  it('RF-CORE-01 accepts a well-formed scene', () => {
    expect(parseSceneDoc(base()).ok).toBe(true)
  })

  it('RF-CORE-01 rejects a rotation that is not a multiple of 90', () => {
    const doc = { ...base(), objects: [{ asset: 'kenney/altar', x: 1, y: 0, z: 1, rot: 45, scale: 1 }] }
    const r = parseSceneDoc(doc)
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.errors.join(' ')).toContain('rot')
  })

  it('RNF-CORE-01 rejects more than 100 objects and long titles', () => {
    const objects = Array.from({ length: 101 }, () => ({ asset: 'kenney/altar', x: 0, y: 0, z: 0, rot: 0, scale: 1 }))
    const r = parseSceneDoc({ ...base(), title: 'x'.repeat(81), objects })
    expect(r.ok).toBe(false)
    if (!r.ok) {
      expect(r.errors.some((e) => e.startsWith('title'))).toBe(true)
      expect(r.errors.some((e) => e.startsWith('objects'))).toBe(true)
    }
  })

  it('RF-CORE-01 rejects something that is not an object', () => {
    expect(parseSceneDoc('templo').ok).toBe(false)
  })

  it('RF-CORE-01 accepts w as the west side and rejects the old o', () => {
    expect(parseSceneDoc({ ...base(), entrance: { x: 0, z: 4, side: 'w' } }).ok).toBe(true)
    expect(parseSceneDoc({ ...base(), entrance: { x: 0, z: 4, side: 'o' } }).ok).toBe(false)
  })
})

describe('RF-CORE-03 validateScene', () => {
  it('RF-CORE-03 reports nothing on a correct scene', () => {
    expect(validateScene(base(), footprints)).toEqual([])
  })

  it('RF-CORE-03 reports what leaves the grid', () => {
    const doc = base()
    doc.objects = [{ asset: 'kenney/stela', x: 7, y: 0, z: 7, rot: 0, scale: 1 }]
    expect(validateScene(doc, footprints).map((p) => p.type)).toContain('out_of_bounds')
  })

  it('RF-CORE-03 uses the footprint rotated by 90 degrees', () => {
    const doc = base()
    doc.objects = [{ asset: 'kenney/stela', x: 6, y: 0, z: 7, rot: 90, scale: 1 }]
    expect(validateScene(doc, footprints)).toEqual([])
  })

  it('RF-CORE-03 reports two overlapping objects', () => {
    const doc = base()
    doc.objects.push({ asset: 'kenney/stela', x: 3, y: 0, z: 3, rot: 0, scale: 1 })
    const issues = validateScene(doc, footprints)
    expect(issues).toHaveLength(1)
    expect(issues[0]).toMatchObject({ type: 'overlap', objects: [0, 1] })
  })

  it('RF-CORE-04 accepts an object resting on another', () => {
    const doc = base()
    doc.objects.push({ asset: 'kenney/vase', x: 3, y: 1, z: 4, rot: 0, scale: 1 })
    expect(validateScene(doc, footprints)).toEqual([])
  })

  it('RF-CORE-04 reports a floating object', () => {
    const doc = base()
    doc.objects.push({ asset: 'kenney/vase', x: 5, y: 1, z: 5, rot: 0, scale: 1 })
    expect(validateScene(doc, footprints).map((p) => p.type)).toEqual(['floating'])
  })

  it('RF-CORE-03 reports what blocks the entrance', () => {
    const doc = base()
    doc.objects = [{ asset: 'kenney/altar', x: 4, y: 0, z: 0, rot: 0, scale: 1 }]
    expect(validateScene(doc, footprints).map((p) => p.type)).toEqual(['blocks_entrance'])
  })

  it('RF-CORE-03 reports an asset missing from the catalog', () => {
    const doc = base()
    doc.objects = [{ asset: 'kenney/dragon', x: 1, y: 0, z: 1, rot: 0, scale: 1 }]
    expect(validateScene(doc, footprints).map((p) => p.type)).toEqual(['unknown_asset'])
  })
})
