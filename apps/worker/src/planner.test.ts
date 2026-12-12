import { describe, expect, it } from 'vitest'
import type { CatalogEntry } from './catalog.ts'
import { catalogSummary } from './catalog.ts'
import type { ModelClient, ModelResponse } from './model-client.ts'
import { PLANNER_MODEL, PlannerError, planScene } from './planner.ts'
import { PLANNER_PROMPT } from './prompts/planner-v1.ts'

const catalog: CatalogEntry[] = [
  { id: 'kenney/stela', tags: ['maya', 'stone'], footprint: { w: 1, d: 2, height: 2 } },
  { id: 'kenney/altar', tags: ['maya', 'altar'], footprint: { w: 1, d: 1, height: 1 } },
]

const goodPlan = {
  reply: 'Listo, armé el templo con su altar.',
  title: 'Templo maya',
  grid: { w: 8, d: 8 },
  entrance: { x: 4, z: 0, side: 's' },
  walls: [],
  objects: [{ asset: 'kenney/altar', x: 3, y: 0, z: 4, rot: 0, scale: 1 }],
}

type Request = Parameters<ModelClient['create']>[0]

/** Fake client: returns the queued answers in order and records every request. */
function fakeClient(answers: unknown[], stopReason: ModelResponse['stop_reason'] = 'end_turn') {
  const requests: Request[] = []
  const client: ModelClient = {
    async create(req) {
      requests.push(structuredClone(req))
      const next = answers.shift()
      return {
        stop_reason: stopReason,
        content: [{ type: 'text', citations: null, text: typeof next === 'string' ? next : JSON.stringify(next) }],
        usage: { input_tokens: 100, output_tokens: 50, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 },
      }
    },
  }
  return { client, requests }
}

describe('RF-AG-01 planScene', () => {
  it('RF-AG-01 turns the request into a valid SceneDoc with Sonnet 5.5', async () => {
    const { client, requests } = fakeClient([goodPlan])
    const result = await planScene({ prompt: 'un templo maya con su plaza y un altar', catalog, client })

    expect(result.doc).toEqual({
      version: 1,
      title: 'Templo maya',
      prompt: 'un templo maya con su plaza y un altar',
      grid: { w: 8, d: 8 },
      entrance: { x: 4, z: 0, side: 's' },
      walls: [],
      objects: [{ asset: 'kenney/altar', x: 3, y: 0, z: 4, rot: 0, scale: 1 }],
    })
    expect(result.reply).toBe('Listo, armé el templo con su altar.')
    expect(requests[0]?.model).toBe(PLANNER_MODEL)
    expect(PLANNER_MODEL).toBe('claude-sonnet-5-5')
    expect(result.calls).toHaveLength(1)
  })

  it('RNF-AG-02 sends an invalid answer back with the errors and accepts the fix', async () => {
    const bad = { ...goodPlan, objects: [{ asset: 'kenney/altar', x: 3, y: 0, z: 4, rot: 45, scale: 1 }] }
    const { client, requests } = fakeClient([bad, goodPlan])
    const result = await planScene({ prompt: 'un templo maya', catalog, client })

    expect(result.doc.objects[0]?.rot).toBe(0)
    expect(requests).toHaveLength(2)
    const retry = JSON.stringify(requests[1]?.messages)
    expect(retry).toContain('rot must be 0, 90, 180 or 270')
    expect(result.calls).toHaveLength(2)
  })

  it('RNF-AG-02 gives up after the retry limit with the last errors', async () => {
    const { client } = fakeClient(['not json', 'still not json', 'nope'])
    await expect(planScene({ prompt: 'un templo maya', catalog, client })).rejects.toBeInstanceOf(PlannerError)
  })

  it('RF-AG-01 stops on a refusal instead of parsing it', async () => {
    const { client } = fakeClient([goodPlan], 'refusal')
    await expect(planScene({ prompt: 'x', catalog, client })).rejects.toThrow(/refus/i)
  })

  it('RNF-AG-03 puts the catalog in a cached system block after the fixed prompt', async () => {
    const { client, requests } = fakeClient([goodPlan])
    await planScene({ prompt: 'un templo maya', catalog, client })
    const system = requests[0]?.system
    expect(Array.isArray(system)).toBe(true)
    if (!Array.isArray(system)) return
    expect(system[0]?.text).toBe(PLANNER_PROMPT)
    expect(system[1]?.text).toBe(catalogSummary(catalog))
    expect(system[1]?.cache_control).toEqual({ type: 'ephemeral' })
  })

  it('RNF-AG-03 the catalog summary does not depend on the input order', () => {
    expect(catalogSummary([...catalog].reverse())).toBe(catalogSummary(catalog))
  })

  it('RF-AG-07 asks the model to reply in the language of the request', () => {
    expect(PLANNER_PROMPT).toMatch(/same language as the user/i)
  })

  it('RF-AG-07 keeps an English reply when the request is in English', async () => {
    const { client } = fakeClient([{ ...goodPlan, reply: 'Done, I built the temple with its altar.' }])
    const result = await planScene({ prompt: 'a mayan temple with an altar', catalog, client })
    expect(result.reply).toBe('Done, I built the temple with its altar.')
    expect(result.doc.prompt).toBe('a mayan temple with an altar')
  })
})

describe('RF-MSH-01 named catalog pieces', () => {
  const chacMool: CatalogEntry = {
    id: 'meshy/chac_mool_reclining_stone_statue',
    name: 'Chac Mool',
    tags: ['chac mool', 'statue'],
    footprint: { w: 2, d: 1, height: 1 },
  }
  const withChac = [...catalog, chacMool]
  const planWithChac = {
    ...goodPlan,
    objects: [...goodPlan.objects, { asset: chacMool.id, x: 5, y: 0, z: 2, rot: 0, scale: 1 }],
  }

  it('RF-MSH-01 sends the plan back once when the request names a Meshy piece of the catalog and the plan leaves it out', async () => {
    const { client, requests } = fakeClient([goodPlan, planWithChac])
    const result = await planScene({ prompt: 'Un templo maya con un Chac Mool frente a la escalinata', catalog: withChac, client })

    expect(requests).toHaveLength(2)
    expect(JSON.stringify(requests[1]?.messages)).toContain(chacMool.id)
    expect(result.doc.objects.some((o) => o.asset === chacMool.id)).toBe(true)
    expect(result.calls).toHaveLength(2)
  })

  it('RF-MSH-01 keeps the first plan when it already uses the named piece', async () => {
    const { client, requests } = fakeClient([planWithChac])
    await planScene({ prompt: 'un templo maya con un chac mool', catalog: withChac, client })
    expect(requests).toHaveLength(1)
  })

  it('RF-MSH-01 asks only once and keeps the second plan even without the piece', async () => {
    const { client, requests } = fakeClient([goodPlan, goodPlan])
    const result = await planScene({ prompt: 'un templo maya con un chac mool', catalog: withChac, client })
    expect(requests).toHaveLength(2)
    expect(result.doc.objects).toEqual(goodPlan.objects)
  })

  it('RF-MSH-01 ignores catalog pieces the request does not name, and names inside other words', async () => {
    const { client, requests } = fakeClient([goodPlan])
    await planScene({ prompt: 'un templo maya con un chac moolino', catalog: withChac, client })
    expect(requests).toHaveLength(1)
  })

  it('RF-MSH-01 only checks Meshy pieces, not the Kenney catalog', async () => {
    const named: CatalogEntry[] = [...catalog, { id: 'kenney/fountain', name: 'Fuente', tags: ['fountain'], footprint: { w: 2, d: 2, height: 1 } }]
    const { client, requests } = fakeClient([goodPlan])
    await planScene({ prompt: 'una plaza con una fuente', catalog: named, client })
    expect(requests).toHaveLength(1)
  })
})
