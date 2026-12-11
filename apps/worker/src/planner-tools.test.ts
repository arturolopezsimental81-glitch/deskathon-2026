import { describe, expect, it } from 'vitest'
import { Budget } from './budget.ts'
import type { CatalogEntry } from './catalog.ts'
import type { ModelClient, ModelRequest, ModelResponse } from './model-client.ts'
import { PlannerError } from './planner.ts'
import { PLANNER_TOOLS_MODEL, planSceneWithTools, searchCatalog } from './planner-tools.ts'
import { PLANNER_V2_PROMPT_VERSION } from './prompts/planner-v2.ts'

const catalog: CatalogEntry[] = [
  { id: 'kenney/altar', tags: ['maya', 'altar'], footprint: { w: 1, d: 1, height: 1 } },
  { id: 'kenney/vase', tags: ['maya', 'vase'], footprint: { w: 1, d: 1, height: 0.5 } },
  { id: 'kenney/bench', tags: ['museum', 'bench'], footprint: { w: 2, d: 1, height: 0.5 } },
]

const scene = (vaseY: number) => ({
  title: 'Templo maya',
  grid: { w: 8, d: 8 },
  entrance: { x: 4, z: 0, side: 's' },
  walls: [],
  objects: [
    { asset: 'kenney/altar', x: 3, y: 0, z: 4, rot: 0, scale: 1 },
    { asset: 'kenney/vase', x: 3, y: vaseY, z: 4, rot: 0, scale: 1 },
  ],
})

type Turn = { tool: string; input: unknown } | { text: string }

/** Answers each request with the next scripted turn and keeps what was sent. */
function fakeClient(turns: Turn[]) {
  const requests: ModelRequest[] = []
  let n = 0
  const client: ModelClient = {
    async create(req) {
      requests.push(structuredClone(req))
      const turn = turns.shift()
      if (!turn) throw new Error('no more turns')
      n++
      const content = (
        'tool' in turn
          ? [{ type: 'tool_use', id: `tu_${n}`, name: turn.tool, input: turn.input, caller: { type: 'direct' } }]
          : [{ type: 'text', citations: null, text: turn.text }]
      ) as ModelResponse['content']
      return {
        stop_reason: 'tool' in turn ? 'tool_use' : 'end_turn',
        content,
        usage: { input_tokens: 1000, output_tokens: 300, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 },
      }
    },
  }
  return { client, requests }
}

/** The tool_result blocks the planner sent back in a request. */
const toolResults = (req: ModelRequest | undefined) =>
  JSON.stringify(req?.messages.at(-1)?.content ?? '')

describe('RF-AG-02 planSceneWithTools', () => {
  it('RF-AG-02 offers three strict tools and keeps the catalog in a cached system block', async () => {
    const { client, requests } = fakeClient([{ tool: 'propose_layout', input: { reply: 'Listo.', ...scene(1) } }])
    const r = await planSceneWithTools({ prompt: 'un templo maya', catalog, client })
    const req = requests[0]
    expect(req?.model).toBe(PLANNER_TOOLS_MODEL)
    expect(req?.tools?.map((t) => ('name' in t ? t.name : ''))).toEqual(['search_catalog', 'validate_layout', 'propose_layout'])
    expect(req?.tools?.every((t) => 'strict' in t && t.strict === true)).toBe(true)
    const system = req?.system as { text: string; cache_control?: unknown }[]
    expect(system.at(-1)?.text).toContain('kenney/altar')
    expect(system.at(-1)?.cache_control).toEqual({ type: 'ephemeral' })
    expect(r.doc.objects).toHaveLength(2)
    expect(r.reply).toBe('Listo.')
    expect(r.calls.map((c) => c.promptVersion)).toEqual([PLANNER_V2_PROMPT_VERSION])
  })

  it('RF-AG-02 search_catalog answers with the matching assets, their footprint and height', async () => {
    const { client, requests } = fakeClient([
      { tool: 'search_catalog', input: { query: 'bench' } },
      { tool: 'propose_layout', input: { reply: 'Listo.', ...scene(1) } },
    ])
    const r = await planSceneWithTools({ prompt: 'un museo', catalog, client })
    const sent = toolResults(requests[1])
    expect(sent).toContain('kenney/bench')
    expect(sent).not.toContain('kenney/altar')
    expect(r.tools).toEqual({ search_catalog: 1, validate_layout: 0, propose_layout: 1 })
  })

  it('RF-AG-02 validate_layout runs the real validator and the model fixes what it reports', async () => {
    const { client, requests } = fakeClient([
      { tool: 'validate_layout', input: scene(3) },
      { tool: 'propose_layout', input: { reply: 'Listo.', ...scene(1) } },
    ])
    const r = await planSceneWithTools({ prompt: 'un templo maya', catalog, client })
    expect(toolResults(requests[1])).toContain('floating')
    expect(r.doc.objects[1]?.y).toBe(1)
    expect(r.tools.validate_layout).toBe(1)
  })

  it('RNF-AG-02 a proposal that does not parse goes back as an error and the model tries again', async () => {
    const broken = { reply: 'Listo.', ...scene(1), grid: { w: 0, d: 8 } }
    const { client, requests } = fakeClient([
      { tool: 'propose_layout', input: broken },
      { tool: 'propose_layout', input: { reply: 'Listo.', ...scene(1) } },
    ])
    const r = await planSceneWithTools({ prompt: 'un templo maya', catalog, client })
    expect(toolResults(requests[1])).toContain('"is_error":true')
    expect(r.doc.grid.w).toBe(8)
  })

  it('RF-AG-02 a text answer without a proposal gets one reminder to call propose_layout', async () => {
    const { client, requests } = fakeClient([
      { text: 'Voy a armar el templo.' },
      { tool: 'propose_layout', input: { reply: 'Listo.', ...scene(1) } },
    ])
    await planSceneWithTools({ prompt: 'un templo maya', catalog, client })
    expect(JSON.stringify(requests[1]?.messages.at(-1))).toContain('propose_layout')
  })

  it('RNF-AG-01 stops at the job turn cap when no proposal came', async () => {
    const budget = new Budget({ maxTurns: 2 })
    const { client } = fakeClient([
      { tool: 'search_catalog', input: { query: 'altar' } },
      { tool: 'search_catalog', input: { query: 'vase' } },
      { tool: 'propose_layout', input: { reply: 'Listo.', ...scene(1) } },
    ])
    await expect(planSceneWithTools({ prompt: 'un templo maya', catalog, client, budget })).rejects.toThrow(PlannerError)
    expect(budget.turns).toBe(2)
  })
})

describe('RF-AG-02 searchCatalog', () => {
  it('RF-AG-02 matches words against ids and tags, best match first', () => {
    expect(searchCatalog(catalog, 'maya vase').map((e) => e.id)).toEqual(['kenney/vase', 'kenney/altar'])
    expect(searchCatalog(catalog, 'dragon')).toEqual([])
  })
})
