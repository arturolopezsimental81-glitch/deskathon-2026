// RF-CAT-02: fills the catalog once. Reads the Kenney packs, scales each model to meters,
// centers it on its base, fixes its materials, measures it, uploads the .glb (and its preview, if the pack has one) to the `assets` bucket
// and upserts its row in `assets`. Running it twice updates the same rows.
//
// Run from apps/worker:
//   List what a pack has, to write the selection:
//     node --experimental-strip-types scripts/import-assets.ts --packs D:/kenney --list
//   Check the selection without writing anything (prints the rows):
//     node --experimental-strip-types scripts/import-assets.ts --packs D:/kenney --selection catalog/selection.json --dry-run
//   Import (needs SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY):
//     node --env-file=../../.env.local --experimental-strip-types scripts/import-assets.ts --packs D:/kenney --selection catalog/selection.json
// `--keep-colors` skips the palette below and leaves Kenney's original colors.
// `--only <regex>` re-imports just the files whose name matches, for example `--only ^cliff_`.
//
// `--packs` is a folder with one unzipped pack per subfolder, named like `castle-kit`.

import { readdir, readFile } from 'node:fs/promises'
import { basename, extname, join } from 'node:path'
import { parseArgs } from 'node:util'
import { Logger, NodeIO } from '@gltf-transform/core'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { centerOnBase, duplicateIds, fixMaterials, measure, paletteFor, rowFor, type AssetRow, type PaletteRule, type SelectionEntry } from '../src/asset-import.ts'

const LICENSE = 'CC0-1.0'
const BUCKET = 'assets'
/** Same sources as CREDITS.md. */
const PACK_URLS: Record<string, string> = {
  'nature-kit': 'https://kenney.nl/assets/nature-kit',
  'castle-kit': 'https://kenney.nl/assets/castle-kit',
  'furniture-kit': 'https://kenney.nl/assets/furniture-kit',
  'graveyard-kit': 'https://kenney.nl/assets/graveyard-kit',
  'fantasy-town-kit': 'https://kenney.nl/assets/fantasy-town-kit',
}

/**
 * Kenney is in tile units. With these, a furniture wall is 2.58 m (the assembler's walls are
 * 2.5 m) and a palm tree about 3 m (René's measure in inventario.json, 10 Dec).
 */
const PACK_SCALE: Record<string, number> = {
  'nature-kit': 2,
  'castle-kit': 3,
  'furniture-kit': 2,
  'graveyard-kit': 2,
  'fantasy-town-kit': 2,
}
/**
 * Kenney's nature-kit stone is white-blue and its grass turquoise: a temple does not read as
 * Maya. Sand stone and green plants, by material name (seen in demo/plaza-maya.png).
 */
const PALETTE: Record<string, Record<string, string>> = {
  'nature-kit': { stone: '#d9c9a3', stoneDark: '#a8956f', grass: '#4f9a3c', leafsGreen: '#3f8f3a' },
}
/**
 * nature-kit's stone blocks and steps carry a grass top: a pyramid built from them read as a
 * green hill (seen in scene 7im9tgi2, 11 Dec). Their top becomes a lighter sand, so the steps
 * still read in the light.
 */
const PALETTE_RULES: PaletteRule[] = [{ pack: 'nature-kit', file: /^cliff_.*_stone$/, palette: { grass: '#e6dabb' } }]

const { values: args } = parseArgs({
  options: {
    packs: { type: 'string' },
    selection: { type: 'string' },
    list: { type: 'boolean', default: false },
    'dry-run': { type: 'boolean', default: false },
    'keep-colors': { type: 'boolean', default: false },
    only: { type: 'string' },
  },
})

const UPLOAD_ATTEMPTS = 3
const RETRY_DELAY_MS = 1500

/** Uploads to the bucket, retrying a dropped connection (seen once as "fetch failed"). */
async function uploadWithRetry(db: SupabaseClient, path: string, body: Uint8Array, contentType: string): Promise<void> {
  for (let attempt = 1; ; attempt++) {
    const up = await db.storage.from(BUCKET).upload(path, body, { contentType, upsert: true })
    if (!up.error) return
    if (attempt >= UPLOAD_ATTEMPTS) throw new Error(`upload ${path}: ${up.error.message}`)
    console.error(`upload ${path}: ${up.error.message}, retrying (${attempt}/${UPLOAD_ATTEMPTS})`)
    await new Promise((r) => setTimeout(r, RETRY_DELAY_MS * attempt))
  }
}

async function walk(dir: string): Promise<string[]> {
  const out: string[] = []
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, e.name)
    if (e.isDirectory()) out.push(...(await walk(p)))
    else out.push(p)
  }
  return out
}

/**
 * Files of one pack by name without extension: the .glb models and a preview for each.
 * Packs with a `Previews` folder use it. nature-kit and furniture-kit only have
 * `Isometric/<name>_NE.png` (and NW, SE, SW): the NE view is the preview.
 */
async function indexPack(dir: string): Promise<{ glb: Map<string, string>; png: Map<string, string> }> {
  const glb = new Map<string, string>()
  const previews = new Map<string, string>()
  const isometric = new Map<string, string>()
  for (const f of await walk(dir)) {
    const stem = basename(f, extname(f))
    const ext = extname(f).toLowerCase()
    if (ext === '.glb' && !glb.has(stem)) glb.set(stem, f)
    if (ext !== '.png') continue
    if (/[\\/]previews[\\/]/i.test(f) && !previews.has(stem)) previews.set(stem, f)
    if (/[\\/]isometric[\\/]/i.test(f) && stem.endsWith('_NE')) isometric.set(stem.slice(0, -3), f)
  }
  return { glb, png: new Map([...isometric, ...previews]) }
}

async function listPacks(root: string): Promise<void> {
  for (const pack of (await readdir(root, { withFileTypes: true })).filter((d) => d.isDirectory())) {
    const { glb, png } = await indexPack(join(root, pack.name))
    console.log(`\n${pack.name}: ${glb.size} .glb, ${png.size} previews`)
    console.log([...glb.keys()].sort().join('  '))
  }
}

async function main(): Promise<void> {
  if (!args.packs) throw new Error('Missing --packs <folder with the unzipped packs>')
  if (args.list) return listPacks(args.packs)
  if (!args.selection) throw new Error('Missing --selection <file.json>')

  const all = JSON.parse(await readFile(args.selection, 'utf8')) as SelectionEntry[]
  // --only <regex> re-imports just the matching files (upsert keeps the rest as they are).
  const only = args.only ? new RegExp(args.only) : null
  const selection = only ? all.filter((e) => only.test(e.file)) : all
  const dup = duplicateIds(selection)
  if (dup.length > 0) throw new Error(`Two files share these ids, give one of them an "id": ${dup.join(', ')}`)

  const dryRun = args['dry-run']
  const url = process.env.SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!dryRun && (!url || !key)) throw new Error('Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY, or use --dry-run')
  const db = dryRun ? null : createClient(url!, key!, { auth: { persistSession: false } })

  // The packs declare KHR_materials_unlit and KHR_texture_transform, which no material needs.
  const io = new NodeIO().setLogger(new Logger(Logger.Verbosity.ERROR))
  const packs = new Map<string, Awaited<ReturnType<typeof indexPack>>>()
  const rows: AssetRow[] = []
  const missing: string[] = []

  for (const entry of selection) {
    if (!packs.has(entry.pack)) packs.set(entry.pack, await indexPack(join(args.packs, entry.pack)))
    const files = packs.get(entry.pack)!
    const glbFile = files.glb.get(entry.file)
    if (!glbFile) {
      missing.push(`${entry.pack}/${entry.file}`)
      continue
    }
    const doc = await io.read(glbFile)
    centerOnBase(doc, PACK_SCALE[entry.pack] ?? 1)
    fixMaterials(doc, args['keep-colors'] ? {} : paletteFor(entry.pack, entry.file, PALETTE, PALETTE_RULES))
    const measured = measure(doc)
    const glbPath = `kenney/${entry.pack}/${entry.file}.glb`
    const pngFile = files.png.get(entry.file)
    const thumbPath = pngFile ? `kenney/${entry.pack}/${entry.file}.png` : null

    if (db) {
      await uploadWithRetry(db, glbPath, await io.writeBinary(doc), 'model/gltf-binary')
      if (pngFile && thumbPath) await uploadWithRetry(db, thumbPath, await readFile(pngFile), 'image/png')
    }
    rows.push(rowFor(entry, measured, { glb: glbPath, thumb: thumbPath }, { license: LICENSE, url: PACK_URLS[entry.pack] ?? null }))
  }

  if (missing.length > 0) console.error(`Not found in the packs (${missing.length}): ${missing.join(', ')}`)
  if (db) {
    const res = await db.from('assets').upsert(rows, { onConflict: 'id' })
    if (res.error) throw new Error(`upsert assets: ${res.error.message}`)
    console.log(`Imported ${rows.length} assets into ${BUCKET} and the assets table.`)
  } else {
    for (const r of rows) console.log(`${r.id} | ${r.footprint_w}x${r.footprint_d} | ${r.height_m} m | ${r.tri_count} tris | ${r.tags.join(',')}`)
    const thumbs = rows.filter((r) => r.thumb_path).length
    console.log(`\nDry run: ${rows.length} rows, ${thumbs} with a preview, nothing written.`)
  }
  if (missing.length > 0) process.exitCode = 1
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error)
  process.exitCode = 1
})
