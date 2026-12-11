// Builds panel-pruebas/ar/dist/: index.html, model-viewer bundled locally and a tiny test .glb.
import { build } from 'esbuild'
import { cp, mkdir, rm, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const here = path.dirname(fileURLToPath(import.meta.url))
const dist = path.join(here, 'dist')
await rm(dist, { recursive: true, force: true })
await mkdir(dist, { recursive: true })

await build({
  stdin: { contents: "import '@google/model-viewer'", resolveDir: here, loader: 'js' },
  bundle: true,
  format: 'esm',
  minify: true,
  target: 'es2022',
  outfile: path.join(dist, 'viewer.js'),
})
await cp(path.join(here, 'index.html'), path.join(dist, 'index.html'))

// A 0.3 m orange box with a plane base, written as a binary glTF 2.0 by hand (no Draco).
const h = 0.15
const pos = [
  -h, 0, h, h, 0, h, h, 2 * h, h, -h, 2 * h, h, // front
  h, 0, -h, -h, 0, -h, -h, 2 * h, -h, h, 2 * h, -h, // back
  -h, 2 * h, h, h, 2 * h, h, h, 2 * h, -h, -h, 2 * h, -h, // top
  -h, 0, -h, h, 0, -h, h, 0, h, -h, 0, h, // bottom
  h, 0, h, h, 0, -h, h, 2 * h, -h, h, 2 * h, h, // right
  -h, 0, -h, -h, 0, h, -h, 2 * h, h, -h, 2 * h, -h, // left
]
const nor = [
  [0, 0, 1], [0, 0, -1], [0, 1, 0], [0, -1, 0], [1, 0, 0], [-1, 0, 0],
].flatMap((n) => [...n, ...n, ...n, ...n])
const idx = []
for (let f = 0; f < 6; f++) idx.push(f * 4, f * 4 + 1, f * 4 + 2, f * 4, f * 4 + 2, f * 4 + 3)
const posBuf = Buffer.from(new Float32Array(pos).buffer)
const norBuf = Buffer.from(new Float32Array(nor).buffer)
const idxBuf = Buffer.from(new Uint16Array(idx).buffer)
const bin = Buffer.concat([posBuf, norBuf, idxBuf])
const gltf = {
  asset: { version: '2.0', generator: 'zene-panel-pruebas' },
  scene: 0,
  scenes: [{ nodes: [0] }],
  nodes: [{ mesh: 0, name: 'caja-de-prueba' }],
  meshes: [{ primitives: [{ attributes: { POSITION: 0, NORMAL: 1 }, indices: 2, material: 0 }] }],
  materials: [{ pbrMetallicRoughness: { baseColorFactor: [0.95, 0.5, 0.15, 1], metallicFactor: 0 } }],
  buffers: [{ byteLength: bin.length }],
  bufferViews: [
    { buffer: 0, byteOffset: 0, byteLength: posBuf.length },
    { buffer: 0, byteOffset: posBuf.length, byteLength: norBuf.length },
    { buffer: 0, byteOffset: posBuf.length + norBuf.length, byteLength: idxBuf.length },
  ],
  accessors: [
    { bufferView: 0, componentType: 5126, count: 24, type: 'VEC3', min: [-h, 0, -h], max: [h, 2 * h, h] },
    { bufferView: 1, componentType: 5126, count: 24, type: 'VEC3' },
    { bufferView: 2, componentType: 5123, count: 36, type: 'SCALAR' },
  ],
}
const pad = (b, byte) => Buffer.concat([b, Buffer.alloc((4 - (b.length % 4)) % 4, byte)])
const json = pad(Buffer.from(JSON.stringify(gltf)), 0x20)
const binP = pad(bin, 0)
const total = 12 + 8 + json.length + 8 + binP.length
const head = Buffer.alloc(12)
head.write('glTF', 0, 'ascii')
head.writeUInt32LE(2, 4)
head.writeUInt32LE(total, 8)
const chunk = (len, type) => {
  const c = Buffer.alloc(8)
  c.writeUInt32LE(len, 0)
  c.write(type, 4, 'ascii')
  return c
}
await writeFile(
  path.join(dist, 'prueba.glb'),
  Buffer.concat([head, chunk(json.length, 'JSON'), json, chunk(binP.length, 'BIN\0'), binP]),
)
console.log('Listo: panel-pruebas/ar/dist/')
