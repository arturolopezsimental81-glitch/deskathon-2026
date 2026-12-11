import { Document, getBounds } from '@gltf-transform/core'
import { addBox } from '@zene/scene-assembler'
import { describe, expect, it } from 'vitest'
import { cellsFor, centerOnBase, duplicateIds, idFor, measure, rowFor } from './asset-import.ts'

const GREY: [number, number, number, number] = [0.5, 0.5, 0.5, 1]

/** A model like the ones in the packs: its origin is not at the center of its base. */
function offsetModel(size: [number, number, number], center: [number, number, number]): Document {
  const doc = new Document()
  doc.createBuffer()
  const scene = doc.createScene('model')
  doc.getRoot().setDefaultScene(scene)
  scene.addChild(addBox(doc, 'part', size, center, GREY))
  return doc
}

describe('centerOnBase (RF-CAT-02)', () => {
  it('moves the origin to the center of the base', () => {
    const doc = offsetModel([2, 3, 1], [5, 4, -2])
    centerOnBase(doc)
    const { min, max } = getBounds(doc.getRoot().getDefaultScene()!)
    expect(min[1]).toBeCloseTo(0)
    expect((min[0] + max[0]) / 2).toBeCloseTo(0)
    expect((min[2] + max[2]) / 2).toBeCloseTo(0)
    expect(max[1]).toBeCloseTo(3)
  })

  it('rejects a model without geometry', () => {
    const doc = new Document()
    doc.getRoot().setDefaultScene(doc.createScene('empty'))
    expect(() => centerOnBase(doc)).toThrow('no geometry')
  })
})

describe('measure (RF-CAT-01)', () => {
  it('gives the footprint in cells, the height in meters and the triangles', () => {
    const doc = offsetModel([1.9, 2.25, 0.98], [0, 1, 0])
    centerOnBase(doc)
    expect(measure(doc)).toEqual({ footprint: { w: 2, d: 1, height: 2.25 }, triCount: 12 })
  })

  it('does not count mesh noise as an extra cell', () => {
    expect(cellsFor(1.03)).toBe(1)
    expect(cellsFor(1.2)).toBe(2)
    expect(cellsFor(0.1)).toBe(1)
  })
})

describe('rows', () => {
  it('builds the id from the file name and sorts the tags', () => {
    const entry = { pack: 'castle-kit', file: 'tower-square', tags: ['Tower', 'castle', 'castle'] }
    const row = rowFor(entry, { footprint: { w: 1, d: 1, height: 2 }, triCount: 40 }, { glb: 'kenney/castle-kit/tower-square.glb', thumb: null }, { license: 'CC0-1.0', url: 'https://kenney.nl/assets/castle-kit' })
    expect(row.id).toBe('kenney/tower_square')
    expect(row.tags).toEqual(['castle', 'tower'])
    expect(row.origin).toBe('library')
  })

  it('finds two files that would share an id', () => {
    const entries = [
      { pack: 'nature-kit', file: 'rock-large', tags: [] },
      { pack: 'graveyard-kit', file: 'rock-large', tags: [] },
      { pack: 'graveyard-kit', file: 'rock-large', id: 'kenney/grave_rock', tags: [] },
    ]
    expect(idFor(entries[2]!)).toBe('kenney/grave_rock')
    expect(duplicateIds(entries)).toEqual(['kenney/rock_large'])
  })
})
