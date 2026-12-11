// RF-CAT-02: fills the catalog once. Reads the Kenney packs, centers each model on its base,
// measures it, uploads the .glb (and its preview, if the pack has one) to the `assets` bucket
// and upserts its row in `assets`. Running it twice updates the same rows.
//
// Run from apps/worker:
//   List what a pack has, to write the selection:
//     node --experimental-strip-types scripts/import-assets.ts --packs D:/kenney --list
//   Check the selection without writing anything (prints the rows):
//     node --experimental-strip-types scripts/import-assets.ts --packs D:/kenney --selection catalog/selection.json --dry-run
//   Import (needs SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY):
//     node --env-file=../../.env.local --experimental-strip-types scripts/import-assets.ts --packs D:/kenney --selection catalog/selection.json
//
// `--packs` is a folder with one unzipped pack per subfolder, named like `castle-kit`.

import { readdir, readFile } from 'node:fs/promises'
import { basename, extname, join } from 'node:path'
import { parseArgs } from 'node:util'
import { NodeIO } from '@gltf-transform/core'
import { createClient } from '@supabase/supabase-js'
import { centerOnBase, duplicateIds, measure, rowFor, type AssetRow, type SelectionEntry } from '../src/asset-import.ts'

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

const { values: args } = parseArgs({
  options: {
    packs: { type: 'string' },
    selection: { type: 'string' },
    list: { type: 'boolean', default: false },
    'dry-run': { type: 'boolean', default: false },
  },
})

async function walk(dir: string): Promise<string[]> {
  const out: string[] = []
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, e.name)
    if (e.isDirectory()) out.push(...(await walk(p)))
    else out.push(p)
  }
  return out
}

/** Files of one pack by name without extension: the .glb models and the .png previews. */
async function indexPack(dir: string): Promise<{ glb: Map<string, string>; png: Map<string, string> }> {
  const glb = new Map<string, string>()
  const png = new Map<string, string>()
  for (const f of await walk(dir)) {
    const stem = basename(f, extname(f))
    const ext = extname(f).toLowerCase()
    if (ext === '.glb' && !glb.has(stem)) glb.set(stem, f)
    if (ext === '.png' && /preview/i.test(f) && !png.has(stem)) png.set(stem, f)
  }
  return { glb, png }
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

  const selection = JSON.parse(await readFile(args.selection, 'utf8')) as SelectionEntry[]
  const dup = duplicateIds(selection)
  if (dup.length > 0) throw new Error(`Two files share these ids, give one of them an "id": ${dup.join(', ')}`)

  const dryRun = args['dry-run']
  const url = process.env.SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!dryRun && (!url || !key)) throw new Error('Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY, or use --dry-run')
  const db = dryRun ? null : createClient(url!, key!, { auth: { persistSession: false } })

  const io = new NodeIO()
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
    centerOnBase(doc)
    const measured = measure(doc)
    const glbPath = `kenney/${entry.pack}/${entry.file}.glb`
    const pngFile = files.png.get(entry.file)
    const thumbPath = pngFile ? `kenney/${entry.pack}/${entry.file}.png` : null

    if (db) {
      const up = await db.storage.from(BUCKET).upload(glbPath, await io.writeBinary(doc), { contentType: 'model/gltf-binary', upsert: true })
      if (up.error) throw new Error(`upload ${glbPath}: ${up.error.message}`)
      if (pngFile && thumbPath) {
        const upThumb = await db.storage.from(BUCKET).upload(thumbPath, await readFile(pngFile), { contentType: 'image/png', upsert: true })
        if (upThumb.error) throw new Error(`upload ${thumbPath}: ${upThumb.error.message}`)
      }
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
    console.log(`\nDry run: ${rows.length} rows, nothing written.`)
  }
  if (missing.length > 0) process.exitCode = 1
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error)
  process.exitCode = 1
})
