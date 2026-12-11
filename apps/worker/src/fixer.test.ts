import { validateScene, type SceneDoc } from '@zene/scene-core'
import { describe, expect, it } from 'vitest'
import { footprintsOf, type CatalogEntry } from './catalog.ts'
import { FIXER_MAX_ROUNDS, FIXER_MODEL, fixScene } from './fixer.ts'
import type { ModelClient, ModelResponse } from './model-client.ts'

const catalog: CatalogEntry[] = [
  { id: 'kenney/altar', tags: ['maya', 'altar'], footprint: { w: 1, d: 1, height: 1 } },
  { id: 'kenney/vase', tags: ['maya', 'vase'], footprint: { w: 1, d: 1, height: 0.5 } },
]

// Trap scene: the vase floats at 1 m with nothing below it.
const trap = (): SceneDoc => ({
  version: 1,
  title: 'Templo maya',
  prompt: 'un templo maya con un altar',
  grid: { w: 8, d: 8 },
  entrance: { x: 4, z: 0, side: 's' },
  walls: [],
  objects: [
    { asset: 'kenney/altar', x: 3, y: 0, z: 4, rot: 0, scale: 1 },
    { asset: 'kenney/vase', x: 6, y: 1, z: 6, rot: 0, scale: 1 },
  ],
})

const fixedObjects: SceneDoc['objects'] = [
  { asset: 'kenney/altar', x: 3, y: 0, z: 4, rot: 0, scale: 1 },
  { asset: 'kenney/vase', x: 6, y: 0, z: 6, rot: 0, scale: 1 },
]

type Request = Parameters<ModelClient['create']>[0]

function fakeClient(answers: unknown[]) {
  const requests: Request[] = []
  const client: ModelClient = {
    async create(req) {
      requests.push(structuredClone(req))
      const next = answers.shift()
      const res: ModelResponse = {
        stop_reason: 'end_turn',
        content: [{ type: 'text', citations: null, text: typeof next === 'string' ? next : JSON.stringify(next) }],
        usage: { input_tokens: 80, output_tokens: 40, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 },
      }
      return res
    },
  }
  return { client, requests }
}

describe('RF-AG-03 fixScene', () => {
  it('RF-AG-03 makes no model call when the scene already passes', async () => {
    const doc = trap()
    doc.objects = fixedObjects
    const { client, requests } = fakeClient([])
    const result = await fixScene({ doc, catalog, client })
    expect(requests).toHaveLength(0)
    expect(result.issues).toEqual([])
    expect(result.events).toEqual([])
  })

  it('RF-02 a trap scene is rejected by the validator and then fixed by Haiku 5.5', async () => {
    const { client, requests } = fakeClient([{ objects: fixedObjects }])
    const result = await fixScene({ doc: trap(), catalog, client })

    expect(requests[0]?.model).toBe(FIXER_MODEL)
    expect(FIXER_MODEL).toBe('claude-haiku-5-5')
    expect(JSON.stringify(requests[0]?.messages)).toContain('floating')
    expect(result.issues).toEqual([])
    expect(validateScene(result.doc, footprintsOf(catalog))).toEqual([])
    expect(result.events.map((e) => `${e.agent}:${e.kind}`)).toEqual(['reviewer:reject', 'validator:fix'])
    expect(result.events[0]?.data).toMatchObject({ round: 1, issues: [{ type: 'floating', objects: [1] }] })
    expect(result.calls).toHaveLength(1)
  })

  it('RF-AG-03 keeps everything except the objects unchanged', async () => {
    const { client } = fakeClient([{ objects: fixedObjects }])
    const result = await fixScene({ doc: trap(), catalog, client })
    const { objects: _a, ...before } = trap()
    const { objects: _b, ...after } = result.doc
    expect(after).toEqual(before)
  })

  it('RF-AG-03 stops after 3 rounds and returns the issues that remain', async () => {
    const stillFloating = trap().objects
    const { client, requests } = fakeClient([{ objects: stillFloating }, { objects: stillFloating }, { objects: stillFloating }])
    const result = await fixScene({ doc: trap(), catalog, client })
    expect(requests).toHaveLength(FIXER_MAX_ROUNDS)
    expect(FIXER_MAX_ROUNDS).toBe(3)
    expect(result.issues.map((i) => i.type)).toEqual(['floating'])
    expect(result.events.filter((e) => e.kind === 'reject')).toHaveLength(3)
  })

  it('RNF-AG-02 an invalid answer uses up a round and its errors go back to the model', async () => {
    const { client, requests } = fakeClient(['not json', { objects: fixedObjects }])
    const result = await fixScene({ doc: trap(), catalog, client })
    expect(requests).toHaveLength(2)
    expect(JSON.stringify(requests[1]?.messages)).toContain('not valid JSON')
    expect(result.issues).toEqual([])
  })
})
