import { describe, expect, it } from 'vitest'
import { Budget } from './budget.ts'
import type { CatalogEntry } from './catalog.ts'
import type { AgentEvent } from './events.ts'
import { FIXER_MODEL } from './fixer.ts'
import type { ModelClient, ModelResponse } from './model-client.ts'
import { PLANNER_MODEL } from './planner.ts'
import { runCreateScene } from './pipeline.ts'
import { SCENE_BUDGET_USD, totalCost } from './pricing.ts'

const catalog: CatalogEntry[] = [
  { id: 'kenney/altar', tags: ['maya', 'altar'], footprint: { w: 1, d: 1, height: 1 } },
  { id: 'kenney/vase', tags: ['maya', 'vase'], footprint: { w: 1, d: 1, height: 0.5 } },
]

const plan = (vaseY: number) => ({
  reply: 'Listo, armé el templo.',
  title: 'Templo maya',
  grid: { w: 8, d: 8 },
  entrance: { x: 4, z: 0, side: 's' },
  walls: [],
  objects: [
    { asset: 'kenney/altar', x: 3, y: 0, z: 4, rot: 0, scale: 1 },
    { asset: 'kenney/vase', x: 6, y: vaseY, z: 6, rot: 0, scale: 1 },
  ],
})

/** Answers by model: the planner gets the plan, the fixer gets the fixed objects. */
function fakeClient(planAnswer: unknown, fixAnswers: unknown[], tokens = { input: 1000, output: 500 }, log: string[] = []) {
  const models: string[] = []
  const client: ModelClient = {
    async create(req) {
      models.push(req.model)
      log.push(`call:${req.model}`)
      const answer = req.model === PLANNER_MODEL ? planAnswer : fixAnswers.shift()
      const res: ModelResponse = {
        stop_reason: 'end_turn',
        content: [{ type: 'text', citations: null, text: JSON.stringify(answer) }],
        usage: { input_tokens: tokens.input, output_tokens: tokens.output, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 },
      }
      return res
    },
  }
  return { client, models }
}

describe('RF-01 runCreateScene', () => {
  it('RF-01 plans, validates and computes the transforms of a clean scene', async () => {
    const { client, models } = fakeClient(plan(0), [])
    const r = await runCreateScene({ prompt: 'un templo maya', catalog, client })
    expect(models).toEqual([PLANNER_MODEL])
    expect(r.issues).toEqual([])
    expect(r.transforms).toHaveLength(2)
    expect(r.reply).toBe('Listo, armé el templo.')
    expect(r.events.map((e) => `${e.agent}:${e.kind}`)).toEqual(['planner:plan', 'placer:plan', 'reviewer:plan'])
    expect(r.events[0]?.data).toMatchObject({ title: 'Templo maya', objects: 2 })
    expect(r.events[1]?.data).toMatchObject({ step: 'search', objects: 2, assets: 2, missing: [] })
    expect(r.events[2]?.data).toMatchObject({ step: 'check', objects: 2, issues: 0, stopped: null })
  })

  it('RF-02 a rejected plan goes through the fixer and the timeline shows plan, reject, fix', async () => {
    const { client, models } = fakeClient(plan(1), [{ objects: plan(0).objects }])
    const r = await runCreateScene({ prompt: 'un templo maya', catalog, client })
    expect(models).toEqual([PLANNER_MODEL, FIXER_MODEL])
    expect(r.issues).toEqual([])
    expect(r.events.map((e) => `${e.agent}:${e.kind}`)).toEqual([
      'planner:plan',
      'placer:plan',
      'reviewer:reject',
      'validator:fix',
      'reviewer:plan',
    ])
  })

  it('RF-AG-05 each event is emitted when it happens, between the model calls', async () => {
    const log: string[] = []
    const { client } = fakeClient(plan(1), [{ objects: plan(0).objects }], undefined, log)
    const emit = async (e: AgentEvent) => {
      log.push(`event:${e.agent}:${e.kind}`)
    }
    const r = await runCreateScene({ prompt: 'un templo maya', catalog, client, emit })
    expect(log).toEqual([
      `call:${PLANNER_MODEL}`,
      'event:planner:plan',
      'event:placer:plan',
      'event:reviewer:reject',
      `call:${FIXER_MODEL}`,
      'event:validator:fix',
      'event:reviewer:plan',
    ])
    expect(r.events).toHaveLength(5)
  })

  it('RF-AG-05 the Buscador reports an asset that is not in the catalog', async () => {
    const answer = plan(0)
    answer.objects.push({ asset: 'kenney/jaguar', x: 1, y: 0, z: 1, rot: 0, scale: 1 })
    const { client } = fakeClient(answer, [{ objects: plan(0).objects }])
    const r = await runCreateScene({ prompt: 'un templo maya con un jaguar', catalog, client })
    expect(r.events[1]?.data).toMatchObject({ step: 'search', objects: 3, missing: ['kenney/jaguar'] })
  })

  it('RNF-AG-01 the fixer stops at the turn cap and the Revisor says why', async () => {
    const budget = new Budget()
    const spent = { model: PLANNER_MODEL, promptVersion: 'test', inputTokens: 0, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0 }
    for (let i = 0; i < 6; i++) budget.record(spent)
    const still = plan(1).objects
    const { client, models } = fakeClient(plan(1), [{ objects: still }, { objects: still }, { objects: still }])
    const r = await runCreateScene({ prompt: 'un templo maya', catalog, client, budget })
    // 6 turns were spent before: the planner takes the 7th and the fixer only gets the 8th.
    expect(models).toEqual([PLANNER_MODEL, FIXER_MODEL])
    expect(budget.turns).toBe(8)
    expect(r.stoppedBy).toBe('turns')
    expect(r.issues.map((i) => i.type)).toEqual(['floating'])
    expect(r.events.at(-1)).toMatchObject({ agent: 'reviewer', data: { step: 'check', issues: 1, stopped: 'turns' } })
  })

  it('RNF-AG-01 the planner does not start when the job has no turns left', async () => {
    const budget = new Budget({ maxTurns: 0 })
    const { client, models } = fakeClient(plan(0), [])
    await expect(runCreateScene({ prompt: 'un templo maya', catalog, client, budget })).rejects.toThrow(/turn/)
    expect(models).toEqual([])
  })

  it('RF-AG-06 reports every call and the total cost of the scene', async () => {
    const { client } = fakeClient(plan(1), [{ objects: plan(0).objects }])
    const r = await runCreateScene({ prompt: 'un templo maya', catalog, client })
    expect(r.calls.map((c) => c.model)).toEqual([PLANNER_MODEL, FIXER_MODEL])
    expect(r.costUsd).toBeCloseTo(totalCost(r.calls))
    expect(r.costUsd).toBeGreaterThan(0)
  })

  it('RNF-AG-01 skips the fixer when the planner already spent the budget', async () => {
    // 0.25 USD of Sonnet 5.5 output is 25,000 tokens at 10 USD per million.
    const { client, models } = fakeClient(plan(1), [{ objects: plan(0).objects }], { input: 1000, output: 30000 })
    const r = await runCreateScene({ prompt: 'un templo maya', catalog, client })
    expect(r.costUsd).toBeGreaterThan(SCENE_BUDGET_USD)
    expect(models).toEqual([PLANNER_MODEL])
    expect(r.stoppedBy).toBe('cost')
    expect(r.events.at(-1)).toMatchObject({ agent: 'reviewer', data: { step: 'check', issues: 1, stopped: 'cost' } })
    expect(r.issues.map((i) => i.type)).toEqual(['floating'])
  })
})
