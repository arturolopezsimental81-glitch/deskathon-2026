import { NodeIO } from '@gltf-transform/core'
import type { SceneDoc } from '@zene/scene-core'
import { describe, expect, it } from 'vitest'
import type { CatalogEntry } from './catalog.ts'
import { EDITOR_MODEL } from './editor.ts'
import { MAX_ATTEMPTS, processNext } from './loop.ts'
import type { LlmCall, ModelClient, ModelResponse } from './model-client.ts'
import { PLACEHOLDER_CATALOG } from './placeholder.ts'
import { PLANNER_MODEL } from './planner.ts'
import { runJob } from './run-job.ts'
import type { GlbUrls, Job, SceneRow, TimelineEvent, WorkerStore } from './store.ts'

const catalog: CatalogEntry[] = [
  { id: 'kenney/altar', tags: ['maya', 'altar'], footprint: { w: 1, d: 1, height: 1 } },
  { id: 'kenney/stela', tags: ['maya', 'stela'], footprint: { w: 1, d: 1, height: 2 } },
]

const plan = {
  reply: 'Listo, armé el templo.',
  title: 'Templo maya',
  grid: { w: 8, d: 8 },
  entrance: { x: 4, z: 0, side: 's' },
  walls: [],
  objects: [
    { asset: 'kenney/altar', x: 3, y: 0, z: 4, rot: 0, scale: 1 },
    { asset: 'kenney/stela', x: 6, y: 0, z: 6, rot: 0, scale: 1 },
  ],
}

function fakeClient(answers: Record<string, unknown[]>) {
  const models: string[] = []
  const client: ModelClient = {
    async create(req) {
      models.push(req.model)
      const answer = answers[req.model]?.shift()
      if (answer instanceof Error) throw answer
      const res: ModelResponse = {
        stop_reason: 'end_turn',
        content: [{ type: 'text', citations: null, text: JSON.stringify(answer) }],
        usage: { input_tokens: 1000, output_tokens: 500, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 },
      }
      return res
    },
  }
  return { client, models }
}

/** An in-memory copy of the tables and the bucket the worker touches. */
function memoryStore(scene: Partial<SceneRow> = {}, assets: CatalogEntry[] = catalog) {
  const state = {
    jobs: [] as (Job & { status: string; error: string | null; run_after: Date | null })[],
    scene: { id: 'scene-1', prompt: 'un templo maya', doc: null, version: 0, cost_usd: 0, status: 'queued', ...scene } as SceneRow & {
      status: string
      urls?: GlbUrls
      title?: string
    },
    versions: [] as { version: number; doc: SceneDoc; messageId: string | null }[],
    messages: [] as { id: string; role: string; text: string; version: number | null }[],
    events: [] as TimelineEvent[],
    calls: [] as LlmCall[],
    files: new Map<string, Uint8Array>(),
  }
  const store: WorkerStore = {
    async claimJob() {
      const job = state.jobs.find((j) => j.status === 'queued')
      if (!job) return null
      job.status = 'running'
      job.attempt += 1
      return { ...job }
    },
    async finishJob(id) {
      const j = state.jobs.find((x) => x.id === id)
      if (j) j.status = 'done'
    },
    async retryJob(id, error, runAfter) {
      const j = state.jobs.find((x) => x.id === id)
      if (j) Object.assign(j, { status: 'queued', error, run_after: runAfter })
    },
    async failJob(id, error) {
      const j = state.jobs.find((x) => x.id === id)
      if (j) Object.assign(j, { status: 'failed', error })
    },
    async getScene() {
      return structuredClone(state.scene)
    },
    async setSceneStatus(_id, status) {
      state.scene.status = status
    },
    async publishVersion({ doc, urls, costUsd, messageId }) {
      state.versions.push({ version: doc.version, doc, messageId })
      Object.assign(state.scene, { status: 'ready', doc, version: doc.version, title: doc.title, cost_usd: costUsd, urls })
    },
    async addMessage(_id, role, text, version) {
      const id = `msg-${state.messages.length + 1}`
      state.messages.push({ id, role, text, version })
      return id
    },
    async addEvents(_job, _scene, events) {
      state.events.push(...events)
    },
    async addLlmCalls(_scene, calls) {
      state.calls.push(...calls)
    },
    async loadCatalog() {
      return assets
    },
    async uploadScene(path, bytes) {
      state.files.set(path, bytes)
      return `https://example.test/${path}`
    },
    assets: { load: async () => null },
  }
  const addJob = (kind: Job['kind'], payload: Record<string, unknown> = {}) => {
    const job = { id: `job-${state.jobs.length + 1}`, scene_id: state.scene.id, kind, attempt: 0, payload, status: 'queued', error: null, run_after: null }
    state.jobs.push(job)
    return job
  }
  return { store, state, addJob }
}

/** The plan as a stored SceneDoc, version 1. */
function storedDoc(): SceneDoc {
  const { reply: _reply, ...rest } = structuredClone(plan)
  return { version: 1, prompt: 'un templo maya', ...rest } as SceneDoc
}

const handler = (store: WorkerStore, client: ModelClient) => (job: Job) => runJob(job, { store, client })
const timeline = (events: TimelineEvent[]) => events.map((e) => `${e.agent}:${e.kind}`)

describe('RF-WRK-01 runJob', () => {
  it('RF-WRK-01 create_scene plans, uploads three .glb in v1 and leaves the scene ready', async () => {
    const { store, state, addJob } = memoryStore()
    const { client } = fakeClient({ [PLANNER_MODEL]: [plan] })
    addJob('create_scene')
    expect(await processNext(store, 'w1', handler(store, client))).toBe(true)

    expect(state.jobs[0]?.status).toBe('done')
    expect(state.scene).toMatchObject({ status: 'ready', version: 1, title: 'Templo maya' })
    expect([...state.files.keys()]).toEqual(['scenes/scene-1/v1/web.glb', 'scenes/scene-1/v1/ar.glb', 'scenes/scene-1/v1/export.glb'])
    expect(state.scene.urls?.ar).toBe('https://example.test/scenes/scene-1/v1/ar.glb')
    expect(state.scene.cost_usd).toBeGreaterThan(0)
    expect(state.calls).toHaveLength(1)
    expect(state.messages.map((m) => `${m.role}:${m.text}`)).toEqual(['user:un templo maya', 'agent:Listo, armé el templo.'])
    expect(state.versions[0]?.messageId).toBe('msg-1')
    expect(timeline(state.events)).toEqual(['planner:plan', 'placer:plan', 'reviewer:plan', 'validator:plan', 'reviewer:done'])
  })

  it('RF-AG-05 a normal run leaves events from the 4 agents of the timeline', async () => {
    const { store, state, addJob } = memoryStore()
    const { client } = fakeClient({ [PLANNER_MODEL]: [plan] })
    addJob('create_scene')
    await processNext(store, 'w1', handler(store, client))
    expect(new Set(state.events.map((e) => e.agent))).toEqual(new Set(['planner', 'placer', 'reviewer', 'validator']))
    expect(state.events.find((e) => e.data.step === 'build')?.data).toMatchObject({ objects: 2, files: 3, missing: [] })
  })

  it('RF-AG-05 the events reach the store while the job is still running', async () => {
    const { store, state, addJob } = memoryStore()
    const floating = structuredClone(plan)
    floating.objects[1] = { asset: 'kenney/stela', x: 6, y: 1, z: 6, rot: 0, scale: 1 }
    const seenDuringFix: string[] = []
    let sceneDuringFix = ''
    const client: ModelClient = {
      async create(req) {
        const answer = req.model === PLANNER_MODEL ? floating : { objects: plan.objects }
        if (req.model !== PLANNER_MODEL) {
          seenDuringFix.push(...timeline(state.events))
          sceneDuringFix = state.scene.status
        }
        return {
          stop_reason: 'end_turn',
          content: [{ type: 'text', citations: null, text: JSON.stringify(answer) }],
          usage: { input_tokens: 1000, output_tokens: 500, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 },
        }
      },
    }
    addJob('create_scene')
    await processNext(store, 'w1', handler(store, client))
    expect(sceneDuringFix).toBe('running')
    expect(seenDuringFix).toEqual(['planner:plan', 'placer:plan', 'reviewer:reject'])
    expect(timeline(state.events)).toEqual([
      'planner:plan',
      'placer:plan',
      'reviewer:reject',
      'validator:fix',
      'reviewer:plan',
      'validator:plan',
      'reviewer:done',
    ])
    expect(state.scene.status).toBe('ready')
  })

  it('RF-WRK-01 an asset the storage does not have becomes a box, so the scene still has every object', async () => {
    const { store, state, addJob } = memoryStore()
    const { client } = fakeClient({ [PLANNER_MODEL]: [plan] })
    addJob('create_scene')
    await processNext(store, 'w1', handler(store, client))
    const web = state.files.get('scenes/scene-1/v1/web.glb')
    if (!web) throw new Error('no web.glb')
    const doc = await new NodeIO().readBinary(web)
    expect(doc.getRoot().listNodes().filter((n) => n.getName().startsWith('obj_'))).toHaveLength(2)
  })

  it('RF-WRK-01 with an empty assets table the planner gets the placeholder catalog', async () => {
    const { store, addJob } = memoryStore({}, [])
    const sent: string[] = []
    const client: ModelClient = {
      async create(req) {
        sent.push(JSON.stringify(req.system))
        throw new Error('stop here')
      },
    }
    addJob('create_scene')
    await processNext(store, 'w1', handler(store, client))
    expect(sent[0]).toContain(PLACEHOLDER_CATALOG[0]?.id)
  })

  it('RF-08 edit_scene applies the message as version 2 and keeps the cost adding up', async () => {
    const { store, state, addJob } = memoryStore({ doc: storedDoc(), version: 1, cost_usd: 0.01 })
    const patch = {
      reply: 'Moví el altar.',
      title: null,
      update: [{ index: 0, object: { asset: 'kenney/altar', x: 4, y: 0, z: 4, rot: 0, scale: 1 } }],
      remove: [],
      add: [],
    }
    const { client, models } = fakeClient({ [EDITOR_MODEL]: [patch] })
    addJob('edit_scene', { message: 'mueve el altar', message_id: 'user-msg' })
    await processNext(store, 'w1', handler(store, client))

    expect(models).toEqual([EDITOR_MODEL])
    expect(state.scene.version).toBe(2)
    expect(state.scene.doc?.objects[0]?.x).toBe(4)
    expect(state.scene.cost_usd).toBeGreaterThan(0.01)
    expect(state.versions[0]?.messageId).toBe('user-msg')
    expect(state.files.has('scenes/scene-1/v2/web.glb')).toBe(true)
  })

  it('RF-WRK-03 rebuild makes a new version without calling the model', async () => {
    const { store, state, addJob } = memoryStore({ doc: storedDoc(), version: 1 })
    const { client, models } = fakeClient({})
    addJob('rebuild')
    await processNext(store, 'w1', handler(store, client))
    expect(models).toEqual([])
    expect(state.scene.version).toBe(2)
    expect(state.files.has('scenes/scene-1/v2/export.glb')).toBe(true)
    expect(state.messages).toEqual([])
  })
})

describe('RNF-WRK-02 retries', () => {
  it('RNF-WRK-02 a failing job is retried, and after 3 attempts the scene fails with the reason', async () => {
    const { store, state, addJob } = memoryStore()
    const { client } = fakeClient({ [PLANNER_MODEL]: [new Error('API down'), new Error('API down'), new Error('API down')] })
    addJob('create_scene')
    for (let i = 0; i < MAX_ATTEMPTS; i++) await processNext(store, 'w1', handler(store, client))

    expect(state.jobs[0]).toMatchObject({ status: 'failed', attempt: 3, error: 'API down' })
    expect(state.scene.status).toBe('failed')
    expect(state.events.at(-1)).toMatchObject({ kind: 'error', message: 'API down' })
    expect(await processNext(store, 'w1', handler(store, client))).toBe(false)
  })

  it('RNF-WRK-02 the first failure goes back to the queue with a later run_after', async () => {
    const { store, state, addJob } = memoryStore()
    const { client } = fakeClient({ [PLANNER_MODEL]: [new Error('API down')] })
    addJob('create_scene')
    await processNext(store, 'w1', handler(store, client), () => 1_000)
    expect(state.jobs[0]?.status).toBe('queued')
    expect(state.jobs[0]?.run_after?.getTime()).toBeGreaterThan(1_000)
    expect(state.scene.status).toBe('running')
  })

  it('RNF-WRK-02 a job that cannot work fails at once, without retries', async () => {
    const { store, state, addJob } = memoryStore()
    const { client } = fakeClient({})
    addJob('edit_scene', {})
    await processNext(store, 'w1', handler(store, client))
    expect(state.jobs[0]?.status).toBe('failed')
    expect(state.jobs[0]?.attempt).toBe(1)
  })
})
