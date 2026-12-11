import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { Document, Logger, NodeIO, type GLTF } from '@gltf-transform/core'
import { describe, expect, it } from 'vitest'
import { embeddedGltf, footprintOf } from '../scripts/bundle-lib.ts'
import { modelFileName } from './assets-names.ts'

const BUNDLE = join(import.meta.dirname, 'bundle')
const io = new NodeIO().setLogger(new Logger(Logger.Verbosity.ERROR))

async function tinyGlb(): Promise<Uint8Array> {
  const doc = new Document()
  const buffer = doc.createBuffer()
  const pos = doc.createAccessor().setType('VEC3').setArray(new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0])).setBuffer(buffer)
  const prim = doc.createPrimitive().setAttribute('POSITION', pos)
  doc.createScene('s').addChild(doc.createNode('n').setMesh(doc.createMesh('m').addPrimitive(prim)))
  return io.writeBinary(doc)
}

describe('panel asset bundle (RF-DSK-02)', () => {
  it('turns a .glb into glTF JSON that needs no other file', async () => {
    const text = await embeddedGltf(io, await tinyGlb())
    const json = JSON.parse(text) as GLTF.IGLTF
    expect(json.meshes).toHaveLength(1)
    expect((json.buffers ?? []).every((b) => b.uri?.startsWith('data:application/octet-stream;base64,'))).toBe(true)
    // It reads back the same mesh.
    expect((await io.readJSON({ json, resources: {} })).getRoot().listMeshes()).toHaveLength(1)
  })

  it('keeps footprints as the catalog gives them', () => {
    expect(footprintOf({ id: 'kenney/a', footprint_w: 2, footprint_d: 3, height_m: '1.250', glb_path: 'x' })).toEqual({ w: 2, d: 3, height: 1.25 })
  })

  it.skipIf(!existsSync(BUNDLE))('the generated bundle has one self-contained model per catalog asset', () => {
    const catalog = JSON.parse(readFileSync(join(BUNDLE, 'catalog.json'), 'utf8')) as Record<string, { w: number; d: number; height: number }>
    const files = new Set(readdirSync(join(BUNDLE, 'models')))
    expect(Object.keys(catalog).length).toBeGreaterThan(0)
    for (const [id, f] of Object.entries(catalog)) {
      expect(files.has(modelFileName(id)), id).toBe(true)
      expect(f.w > 0 && f.d > 0 && f.height > 0, id).toBe(true)
    }
    expect(files.size).toBe(Object.keys(catalog).length)
    for (const file of files) {
      const json = JSON.parse(readFileSync(join(BUNDLE, 'models', file), 'utf8')) as { buffers?: { uri?: string }[]; images?: { uri?: string }[] }
      for (const r of [...(json.buffers ?? []), ...(json.images ?? [])]) expect(r.uri?.startsWith('data:'), file).toBe(true)
    }
  })
})
