import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Mesh } from 'three'
import { parseModel } from './asset-source.ts'
import { decodeDataUri, gltfJsonToGlb } from './embedded-gltf.ts'

const b64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes))
const dataUri = (bytes: Uint8Array) => `data:application/octet-stream;base64,${b64(bytes)}`

/** A one-triangle glTF. With `split`, positions and indices live in two separate buffers. */
function triangle(split: boolean): string {
  const positions = new Uint8Array(new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]).buffer)
  const indices = new Uint8Array(new Uint16Array([0, 1, 2, 0]).buffer) // padded to 8 bytes
  const buffers = split
    ? [{ uri: dataUri(indices), byteLength: 8 }, { uri: dataUri(positions), byteLength: 36 }]
    : [{ uri: dataUri(new Uint8Array([...positions, ...indices])), byteLength: 44 }]
  const bufferViews = split
    ? [{ buffer: 1, byteOffset: 0, byteLength: 36 }, { buffer: 0, byteOffset: 0, byteLength: 6 }]
    : [{ buffer: 0, byteOffset: 0, byteLength: 36 }, { buffer: 0, byteOffset: 36, byteLength: 6 }]
  return JSON.stringify({
    asset: { version: '2.0' },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ mesh: 0, name: 'tri' }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0 }, indices: 1 }] }],
    accessors: [
      { bufferView: 0, componentType: 5126, count: 3, type: 'VEC3', min: [0, 0, 0], max: [1, 1, 0] },
      { bufferView: 1, componentType: 5123, count: 3, type: 'SCALAR' },
    ],
    bufferViews,
    buffers,
  })
}

describe('embedded glTF without fetch (Deska sandbox)', () => {
  beforeEach(() => {
    // Deska's panel sandbox blocks every fetch, data: URIs included.
    vi.stubGlobal('fetch', () => Promise.reject(new Error('fetch is blocked in the Deska sandbox')))
  })
  afterEach(() => vi.unstubAllGlobals())

  it('RF-05 a glTF JSON model with data: buffers loads with no fetch at all', async () => {
    const group = await parseModel(triangle(false))
    const mesh = group.getObjectByName('tri') as Mesh
    expect(mesh.geometry.getAttribute('position').count).toBe(3)
    expect(Array.from(mesh.geometry.getAttribute('position').array)).toEqual([0, 0, 0, 1, 0, 0, 0, 1, 0])
    expect(Array.from(mesh.geometry.getIndex()?.array ?? [])).toEqual([0, 1, 2])
  })

  it('RF-05 several buffers are joined into one GLB chunk with the right offsets', async () => {
    const glb = new DataView(gltfJsonToGlb(triangle(true)))
    expect(glb.getUint32(0, true)).toBe(0x46546c67)
    const group = await parseModel(triangle(true))
    const mesh = group.getObjectByName('tri') as Mesh
    expect(Array.from(mesh.geometry.getAttribute('position').array)).toEqual([0, 0, 0, 1, 0, 0, 0, 1, 0])
    expect(Array.from(mesh.geometry.getIndex()?.array ?? [])).toEqual([0, 1, 2])
  })

  it('RF-05 only base64 data: URIs are accepted, never a network URL', () => {
    expect(Array.from(decodeDataUri('data:application/octet-stream;base64,AQID'))).toEqual([1, 2, 3])
    expect(() => decodeDataUri('https://example.com/model.bin')).toThrow()
  })
})
