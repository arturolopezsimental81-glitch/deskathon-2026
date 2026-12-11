// Builds the three .glb files of a stored scene with this checkout's assembler and writes them to a
// local folder, without uploading anything. Useful to open an export in Blender or Godot (M-4).
// Run from apps/worker:
//   node --env-file=../../.env.local --experimental-strip-types scripts/build-local.ts <slug> <folder>

import { buildGlbs } from '@zene/scene-assembler'
import type { SceneDoc } from '@zene/scene-core'
import { createClient } from '@supabase/supabase-js'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { footprintsOf } from '../src/catalog.ts'
import { withBoxes } from '../src/placeholder.ts'
import { supabaseStore } from '../src/supabase-store.ts'

const [slug, folder] = process.argv.slice(2)
if (!slug || !folder) throw new Error('Usage: build-local.ts <slug> <folder>')
const url = process.env.SUPABASE_URL as string
const key = process.env.SUPABASE_SERVICE_ROLE_KEY as string
const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
const row = (await db.from('scenes').select('doc').eq('slug', slug).single()).data
const doc = row?.doc as SceneDoc | null
if (!doc) throw new Error(`Scene ${slug} has no document`)

const store = supabaseStore(url, key)
const footprints = footprintsOf(await store.loadCatalog())
const glbs = await buildGlbs(doc, footprints, withBoxes(store.assets, footprints))
await mkdir(folder, { recursive: true })
for (const k of ['web', 'ar', 'export'] as const) {
  await writeFile(join(folder, `${k}.glb`), glbs[k])
  console.log(`${k}.glb ${glbs[k].length} bytes`)
}
console.log(`${doc.title}: ${doc.objects.length} objects, missing ${JSON.stringify(glbs.missing)}`)
