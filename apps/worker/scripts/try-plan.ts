// One real run of the planner and the fixer, to check the API wiring and the cost.
// Uses a small TEST catalog with made-up ids until import-assets fills the real one.
//
// Run from apps/worker (costs a few cents):
//   node --env-file=../../.env.local --experimental-strip-types scripts/try-plan.ts "un templo maya con su plaza y un altar"

import Anthropic from '@anthropic-ai/sdk'
import { computeTransforms } from '@zene/scene-core'
import { footprintsOf, type CatalogEntry } from '../src/catalog.ts'
import { fixScene } from '../src/fixer.ts'
import { anthropicClient, type LlmCall } from '../src/model-client.ts'
import { planScene } from '../src/planner.ts'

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

// USD per million tokens (Claude API list prices). Cache writes cost 1.25x input.
const PRICES: Record<string, { input: number; output: number; cacheRead: number }> = {
  'claude-sonnet-5-5': { input: 2, output: 10, cacheRead: 0.1 },
  'claude-haiku-5-5': { input: 0.1, output: 0.5, cacheRead: 0.01 },
}

function cost(calls: LlmCall[]): number {
  return calls.reduce((sum, c) => {
    const p = PRICES[c.model]
    if (!p) return sum
    return sum + (c.inputTokens * p.input + c.cacheWriteTokens * p.input * 1.25 + c.cacheReadTokens * p.cacheRead + c.outputTokens * p.output) / 1e6
  }, 0)
}

const prompt = process.argv[2] ?? 'un templo maya con su plaza y un altar'
const client = anthropicClient(new Anthropic())
const started = Date.now()

const plan = await planScene({ prompt, catalog: TEST_CATALOG, client })
console.log(`\nReply: ${plan.reply}`)
console.log(`Title: ${plan.doc.title} | grid ${plan.doc.grid.w}x${plan.doc.grid.d} | ${plan.doc.objects.length} objects | planner calls: ${plan.calls.length}`)

const fixed = await fixScene({ doc: plan.doc, catalog: TEST_CATALOG, client })
console.log('\nTimeline:')
for (const e of fixed.events) console.log(`  ${e.agent} ${e.kind}: ${e.message} ${JSON.stringify(e.data)}`)
console.log(fixed.issues.length === 0 ? '  validator: scene passes' : `  issues left: ${JSON.stringify(fixed.issues)}`)

const transforms = computeTransforms(fixed.doc, footprintsOf(TEST_CATALOG))
console.log(`\nTransforms computed: ${transforms.length}`)
for (const t of transforms.slice(0, 5)) console.log(`  ${t.asset} at [${t.position.join(', ')}] rot ${t.rotationY.toFixed(2)}`)

const calls = [...plan.calls, ...fixed.calls]
const tokens = calls.reduce((s, c) => s + c.inputTokens + c.outputTokens + c.cacheReadTokens + c.cacheWriteTokens, 0)
console.log(`\nCalls: ${calls.length} | tokens: ${tokens} | cost: ${cost(calls).toFixed(4)} USD | time: ${((Date.now() - started) / 1000).toFixed(1)} s`)
