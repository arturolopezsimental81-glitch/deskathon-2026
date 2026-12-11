// Box meshes made in code: the floor, the walls and the test assets.

import type { Document, Node } from '@gltf-transform/core'

type Vec3 = [number, number, number]

// Each face: normal and its four corners as signs of the half size.
const FACES: { n: Vec3; c: Vec3[] }[] = [
  { n: [1, 0, 0], c: [[1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1]] },
  { n: [-1, 0, 0], c: [[-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]] },
  { n: [0, 1, 0], c: [[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]] },
  { n: [0, -1, 0], c: [[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]] },
  { n: [0, 0, 1], c: [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]] },
  { n: [0, 0, -1], c: [[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]] },
]

/** Adds a node with a box mesh of `size` centered at `center`, with a plain color. */
export function addBox(doc: Document, name: string, size: Vec3, center: Vec3, color: [number, number, number, number]): Node {
  const buffer = doc.getRoot().listBuffers()[0] ?? doc.createBuffer()
  const pos: number[] = []
  const nor: number[] = []
  const idx: number[] = []
  FACES.forEach((f, i) => {
    for (const c of f.c) {
      pos.push(center[0] + (c[0] * size[0]) / 2, center[1] + (c[1] * size[1]) / 2, center[2] + (c[2] * size[2]) / 2)
      nor.push(...f.n)
    }
    const b = i * 4
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3)
  })
  const material = doc.createMaterial(`${name}_material`).setBaseColorFactor(color).setRoughnessFactor(0.9).setMetallicFactor(0)
  const prim = doc
    .createPrimitive()
    .setAttribute('POSITION', doc.createAccessor().setType('VEC3').setArray(new Float32Array(pos)).setBuffer(buffer))
    .setAttribute('NORMAL', doc.createAccessor().setType('VEC3').setArray(new Float32Array(nor)).setBuffer(buffer))
    .setIndices(doc.createAccessor().setType('SCALAR').setArray(new Uint16Array(idx)).setBuffer(buffer))
    .setMaterial(material)
  return doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(prim))
}
