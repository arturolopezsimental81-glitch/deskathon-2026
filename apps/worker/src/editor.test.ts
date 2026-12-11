import type { SceneDoc } from '@zene/scene-core'
import { describe, expect, it } from 'vitest'
import type { CatalogEntry } from './catalog.ts'
import { EDITOR_MODEL, editScene } from './editor.ts'
import { FIXER_MODEL } from './fixer.ts'
import type { ModelClient, ModelResponse } from './model-client.ts'
import { PlannerError } from './planner.ts'
import { EDITOR_PROMPT } from './prompts/editor-v1.ts'

const catalog: CatalogEntry[] = [
  { id: 'kenney/altar', tags: ['maya', 'altar'], footprint: { w: 1, d: 1, height: 1 } },
  { id: 'kenney/stela', tags: ['maya', 'stela'], footprint: { w: 1, d: 1, height: 2 } },
  { id: 'kenney/tree', tags: ['tree'], footprint: { w: 1, d: 1, height: 3 } },
]

const scene = (): SceneDoc => ({
  version: 3,
  title: 'Templo maya',
  prompt: 'un templo maya con su plaza y un altar',
  grid: { w: 10, d: 10 },
  entrance: { x: 5, z: 0, side: 's' },
  walls: [],
  objects: [
    { asset: 'kenney/altar', x: 1, y: 0, z: 1, rot: 0, scale: 1 },
    { asset: 'kenney/stela', x: 8, y: 0, z: 8, rot: 0, scale: 1 },
  ],
})

const moveAltar = {
  reply: 'Moví el altar al centro de la plaza.',
  title: null,
  update: [{ index: 0, object: { asset: 'kenney/altar', x: 5, y: 0, z: 5, rot: 0, scale: 1 } }],
  remove: [],
  add: [],
}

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
        usage: { input_tokens: 100, output_tokens: 50, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 },
      }
      return res
    },
  }
  return { client, requests }
}

describe('RF-AG-04 editScene', () => {
  it('RF-08 "mueve el altar al centro" changes only the altar and bumps the version', async () => {
    const { client, requests } = fakeClient([moveAltar])
    const r = await editScene({ doc: scene(), message: 'mueve el altar al centro', catalog, client })

    expect(requests[0]?.model).toBe(EDITOR_MODEL)
    expect(r.doc.version).toBe(4)
    expect(r.doc.objects[0]).toEqual({ asset: 'kenney/altar', x: 5, y: 0, z: 5, rot: 0, scale: 1 })
    expect(r.doc.objects[1]).toEqual(scene().objects[1])
    expect(r.doc.prompt).toBe(scene().prompt)
    expect(r.reply).toBe('Moví el altar al centro de la plaza.')
    expect(r.issues).toEqual([])
    expect(r.events[0]).toMatchObject({ agent: 'planner', kind: 'plan', data: { edit: true, updated: 1, removed: 0, added: 0 } })
  })

  it('RF-AG-04 sends the numbered scene and the message to the model', async () => {
    const { client, requests } = fakeClient([moveAltar])
    await editScene({ doc: scene(), message: 'mueve el altar al centro', catalog, client })
    const sent = JSON.stringify(requests[0]?.messages)
    expect(sent).toContain('mueve el altar al centro')
    expect(sent).toContain('kenney/stela')
    expect(sent).toContain('\\"index\\":1')
  })

  it('RNF-AG-02 a patch with a bad index goes back to the model with the error', async () => {
    const bad = { ...moveAltar, update: [{ index: 9, object: moveAltar.update[0]?.object }] }
    const { client, requests } = fakeClient([bad, moveAltar])
    const r = await editScene({ doc: scene(), message: 'mueve el altar al centro', catalog, client })
    expect(requests).toHaveLength(2)
    expect(JSON.stringify(requests[1]?.messages)).toContain('9 does not exist')
    expect(r.doc.objects[0]?.x).toBe(5)
  })

  it('RF-02 an edit that breaks the layout goes through the fixer', async () => {
    const onTop = { ...moveAltar, update: [{ index: 0, object: { asset: 'kenney/altar', x: 8, y: 0, z: 8, rot: 0, scale: 1 } }] }
    const { client, requests } = fakeClient([onTop, { objects: [moveAltar.update[0]?.object, scene().objects[1]] }])
    const r = await editScene({ doc: scene(), message: 'pon el altar junto a la estela', catalog, client })
    expect(requests.map((q) => q.model)).toEqual([EDITOR_MODEL, FIXER_MODEL])
    expect(r.events.map((e) => `${e.agent}:${e.kind}`)).toEqual([
      'planner:plan',
      'placer:plan',
      'reviewer:reject',
      'validator:fix',
      'reviewer:plan',
    ])
    expect(r.issues).toEqual([])
  })

  it('RF-AG-07 asks the model to reply in the language of the message', () => {
    expect(EDITOR_PROMPT).toMatch(/same language as the user's message/i)
  })

  it('RNF-AG-02 gives up after 3 invalid patches', async () => {
    const { client } = fakeClient(['x', 'y', 'z'])
    await expect(editScene({ doc: scene(), message: 'algo', catalog, client })).rejects.toBeInstanceOf(PlannerError)
  })
})
