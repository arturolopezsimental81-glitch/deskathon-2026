// Builds the asset package the zene-scenes panel ships (RF-DSK-02): the panel has no network
// inside Deska and `.glb` is not an allowed file type, so every catalog model goes in as glTF JSON
// with its buffers and textures embedded as data URIs, next to a catalog.json of footprints.
// Output: src/bundle/catalog.json and src/bundle/models/<id with / as __>.gltf (see src/assets.ts).
//
// Reads the public catalog (anon key) and the public assets bucket. Run from apps/deska-panel:
//   node --env-file=../../.env.local --experimental-strip-types scripts/bundle-assets.ts

import { mkdir, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { Logger, NodeIO } from '@gltf-transform/core'
import { embeddedGltf, footprintOf, type CatalogRow } from './bundle-lib.ts'
import { modelFileName } from '../src/assets-names.ts'

const OUT = join(import.meta.dirname, '..', 'src', 'bundle')
const ATTEMPTS = 3

const url = process.env.SUPABASE_URL ?? process.env.VITE_SUPABASE_URL
const anon = process.env.VITE_SUPABASE_ANON_KEY ?? process.env.SUPABASE_ANON_KEY
if (!url || !anon) throw new Error('Set SUPABASE_URL and VITE_SUPABASE_ANON_KEY (the public key is enough)')

/** fetch with a few retries: the connection here drops now and then. */
async function get(target: string, init?: RequestInit): Promise<Response> {
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(target, init)
      if (res.ok) return res
      if (attempt >= ATTEMPTS) throw new Error(`${res.status} ${target}`)
    } catch (error) {
      if (attempt >= ATTEMPTS) throw error
    }
    await new Promise((r) => setTimeout(r, 1000 * attempt))
  }
}

const headers = { apikey: anon, Authorization: `Bearer ${anon}` }
const rows = (await (
  await get(`${url}/rest/v1/assets?select=id,footprint_w,footprint_d,height_m,glb_path&order=id`, { headers })
).json()) as CatalogRow[]
if (rows.length === 0) throw new Error('The assets table is empty: run apps/worker/scripts/import-assets.ts first')

await rm(OUT, { recursive: true, force: true })
await mkdir(join(OUT, 'models'), { recursive: true })

const io = new NodeIO().setLogger(new Logger(Logger.Verbosity.ERROR))
let bytes = 0
for (const row of rows) {
  const glb = new Uint8Array(await (await get(`${url}/storage/v1/object/public/assets/${row.glb_path}`)).arrayBuffer())
  const text = await embeddedGltf(io, glb)
  bytes += text.length
  await writeFile(join(OUT, 'models', modelFileName(row.id)), text)
}
const catalog = Object.fromEntries(rows.map((r) => [r.id, footprintOf(r)]))
await writeFile(join(OUT, 'catalog.json'), JSON.stringify(catalog, null, 1) + '\n')
console.log(`Bundled ${rows.length} models, ${(bytes / 1024 / 1024).toFixed(1)} MB of glTF, into src/bundle/`)
