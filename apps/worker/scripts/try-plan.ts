// One real run of the planner and the fixer, to check the API wiring and the cost.
// Uses a small TEST catalog with made-up ids until import-assets fills the real one.
//
// Run from apps/worker (costs a few cents):
//   node --env-file=../../.env.local --experimental-strip-types scripts/try-plan.ts "un templo maya con su plaza y un altar"
// A second argument runs an edit on the result (RF-08):
//   ... scripts/try-plan.ts "un templo maya con su plaza y un altar" "mueve el altar al centro de la plaza"

import Anthropic from '@anthropic-ai/sdk'
import type { CatalogEntry } from '../src/catalog.ts'
import { editScene } from '../src/editor.ts'
import { anthropicClient } from '../src/model-client.ts'
import { runCreateScene, type CreateSceneResult } from '../src/pipeline.ts'

const TEST_CATALOG: CatalogEntry[] = [
  { id: 'test/pyramid_base', tags: ['maya', 'pyramid', 'temple', 'stone'], footprint: { w: 6, d: 6, height: 3 } },
  { id: 'test/temple_top', tags: ['maya', 'temple', 'shrine', 'stone'], footprint: { w: 3, d: 3, height: 2 } },
  { id: 'test/altar', tags: ['maya', 'altar', 'stone'], footprint: { w: 1, d: 1, height: 1 } },
  { id: 'test/stela', tags: ['maya', 'stela', 'stone'], footprint: { w: 1, d: 1, height: 2.5 } },
  { id: 'test/torch', tags: ['torch', 'light', 'fire'], footprint: { w: 1, d: 1, height: 1.5 } },
  { id: 'test/vase', tags: ['vase', 'pottery', 'small'], footprint: { w: 1, d: 1, height: 0.5 } },
  { id: 'test/palm_tree', tags: ['tree', 'palm', 'jungle', 'nature'], footprint: { w: 1, d: 1, height: 4 } },
  { id: 'test/bush', tags: ['bush', 'jungle', 'nature', 'small'], footprint: { w: 1, d: 1, height: 0.8 } },
  { id: 'test/rock', tags: ['rock', 'stone', 'nature'], footprint: { w: 1, d: 1, height: 0.6 } },
  { id: 'test/stone_wall', tags: ['wall', 'stone'], footprint: { w: 2, d: 1, height: 1.5 } },
  { id: 'test/stairs', tags: ['stairs', 'stone'], footprint: { w: 2, d: 2, height: 1 } },
  { id: 'test/bench', tags: ['bench', 'seat', 'stone'], footprint: { w: 2, d: 1, height: 0.5 } },
]

const prompt = process.argv[2] ?? 'un templo maya con su plaza y un altar'
const client = anthropicClient(new Anthropic())
const started = Date.now()

function report(label: string, r: CreateSceneResult): void {
  console.log(`\n=== ${label} ===`)
  console.log(`\nReply: ${r.reply}`)
  console.log(`Title: ${r.doc.title} | grid ${r.doc.grid.w}x${r.doc.grid.d} | ${r.doc.objects.length} objects`)
  console.log('\nTimeline:')
  for (const e of r.events) console.log(`  ${e.agent} ${e.kind}: ${e.message} ${JSON.stringify(e.data)}`)
  console.log(r.issues.length === 0 ? '  validator: scene passes' : `  issues left: ${JSON.stringify(r.issues)}`)
  console.log(`\nTransforms computed: ${r.transforms.length}`)
  for (const t of r.transforms.slice(0, 5)) console.log(`  ${t.asset} at [${t.position.join(', ')}] rot ${t.rotationY.toFixed(2)}`)
  const tokens = r.calls.reduce((s, c) => s + c.inputTokens + c.outputTokens + c.cacheReadTokens + c.cacheWriteTokens, 0)
  console.log(`\nCalls: ${r.calls.length} | tokens: ${tokens} | cost: ${r.costUsd.toFixed(4)} USD${r.overBudget ? ' (over budget)' : ''} | time: ${((Date.now() - started) / 1000).toFixed(1)} s`)
}

const created = await runCreateScene({ prompt, catalog: TEST_CATALOG, client })
report('create', created)

const message = process.argv[3]
if (message) {
  const before = created.doc
  const edited = await editScene({ doc: before, message, catalog: TEST_CATALOG, client })
  report(`edit: ${message}`, edited)
  const same = edited.doc.objects.filter((o, i) => JSON.stringify(o) === JSON.stringify(before.objects[i])).length
  console.log(`Version ${before.version} -> ${edited.doc.version} | unchanged objects: ${same} of ${before.objects.length}`)
}
