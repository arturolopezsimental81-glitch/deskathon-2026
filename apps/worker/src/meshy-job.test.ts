import { getBounds, NodeIO } from '@gltf-transform/core'
import { describe, expect, it } from 'vitest'
import type { AgentEvent } from './events.ts'
import { DeferJob } from './job-errors.ts'
import { MeshyError } from './meshy-client.ts'
import { fitScale } from './meshy-import.ts'
import { MESHY_DEADLINE_MS, requestPiece, runMeshyAsset, type MeshyDeps } from './meshy-job.ts'
import { assetIdFor, normalizePrompt, placePiece, readMissingPiece, type PlacedPiece } from './missing-piece.ts'
import type { Job } from './store.ts'
import { boxGlb, fakeMeshyClient, memoryMeshyStore, task } from './testing/meshy-fakes.ts'

const T0 = Date.UTC(2026, 11, 11, 20, 0, 0)

const rawPiece = { name: 'Reclining Chac Mool stone statue', label: 'Chac Mool', tags: ['Maya', 'statue'], w: 2, d: 1, height: 1.2, x: 4, z: 5, rot: 0, color: '#B8A98A' }

function placed(): PlacedPiece {
  const piece = readMissingPiece(rawPiece)
  if (!piece) throw new Error('piece should parse')
  const doc = { version: 1, prompt: 'x', title: 't', grid: { w: 10, d: 10 }, entrance: { x: 0, z: 0, side: 's' as const }, walls: [], objects: [] }
  return placePiece(doc, [], piece).piece
}

function setup(steps: Parameters<typeof fakeMeshyClient>[0], glb?: Uint8Array, opts: { creditsPerDay?: number; now?: number; createErrors?: Error[] } = {}) {
  let now = opts.now ?? T0
  const { store, state } = memoryMeshyStore(() => now)
  const { client, calls } = fakeMeshyClient(steps, glb, opts.createErrors)
  const deps: MeshyDeps = { store, client, creditsPerDay: opts.creditsPerDay ?? 30, now: () => now }
  const events: AgentEvent[] = []
  const emit = async (e: AgentEvent) => {
    events.push(e)
  }
  return { deps, state, calls, events, emit, tick: (ms: number) => (now += ms) }
}

const statuses = (events: AgentEvent[]) => events.map((e) => `${e.data['status']}${e.data['reason'] ? `:${e.data['reason']}` : ''}`)
const job = (payload: Record<string, unknown>): Job => ({ id: 'job-m', scene_id: 'scene-1', kind: 'meshy_asset', attempt: 1, payload })

/** Runs the job, returning 'defer' when it asked to wait. */
async function run(j: Job, deps: MeshyDeps, emit: (e: AgentEvent) => Promise<void>): Promise<'done' | 'defer'> {
  try {
    await runMeshyAsset(j, deps, emit)
    return 'done'
  } catch (error) {
    if (error instanceof DeferJob) return 'defer'
    throw error
  }
}

describe('RF-MSH-01 missing piece', () => {
  it('RF-MSH-01 reads a valid piece and rejects one out of range', () => {
    expect(readMissingPiece(rawPiece)).toMatchObject({ footprint: { w: 2, d: 1, height: 1.2 }, color: '#b8a98a', tags: ['maya', 'statue'] })
    expect(readMissingPiece({ ...rawPiece, w: 9 })).toBeNull()
    expect(readMissingPiece({ ...rawPiece, color: 'red' })).toBeNull()
    expect(readMissingPiece(null)).toBeNull()
  })

  it('RF-MSH-01 one name gives one catalog id, accents and case aside', () => {
    expect(normalizePrompt('  Chac-Mool  ESTATUA de piedra ')).toBe('chac mool estatua de piedra')
    expect(assetIdFor(normalizePrompt('Chac Mool'))).toBe('meshy/chac_mool')
  })

  it('RF-MSH-01 places the piece as an object and a catalog entry, and reuses one already in the catalog', () => {
    const piece = readMissingPiece(rawPiece)!
    const doc = { version: 1, prompt: 'x', title: 't', grid: { w: 10, d: 10 }, entrance: { x: 0, z: 0, side: 's' as const }, walls: [], objects: [] }
    const fresh = placePiece(doc, [], piece)
    expect(fresh.doc.objects).toEqual([{ asset: 'meshy/reclining_chac_mool_stone_statue', x: 4, y: 0, z: 5, rot: 0, scale: 1 }])
    expect(fresh.catalog.map((e) => e.id)).toEqual(['meshy/reclining_chac_mool_stone_statue'])
    expect(fresh.piece.isNew).toBe(true)
    expect(doc.objects).toEqual([])

    const old = { id: 'meshy/reclining_chac_mool_stone_statue', tags: ['meshy'], footprint: { w: 2, d: 2, height: 1 } }
    const again = placePiece(doc, [old], piece)
    expect(again.catalog).toHaveLength(1)
    expect(again.piece).toMatchObject({ isNew: false, footprint: { w: 2, d: 2, height: 1 } })
  })
})

describe('RF-MSH-02 importMeshyGlb', () => {
  it('RF-MSH-02 one scale keeps the proportions and fits the footprint', () => {
    expect(fitScale([2, 2, 2], { w: 1, d: 1, height: 4 })).toBeCloseTo(0.46)
    expect(fitScale([1, 10, 1], { w: 2, d: 2, height: 2 })).toBeCloseTo(0.2)
  })
})

describe('RF-MSH-01 requestPiece', () => {
  it('RF-MSH-01 saves the box row, reserves the task and says so in the timeline', async () => {
    const { deps, state, events, emit } = setup([])
    const payload = await requestPiece(deps, emit, placed())
    expect(payload).toMatchObject({ asset_id: 'meshy/reclining_chac_mool_stone_statue', glb_path: 'meshy/reclining_chac_mool_stone_statue.glb', requested_at: T0 })
    expect(state.assets.get('meshy/reclining_chac_mool_stone_statue')).toMatchObject({ origin: 'meshy', footprint_w: 2, tri_count: 0 })
    expect(state.tasks).toHaveLength(1)
    expect(statuses(events)).toEqual(['requested'])
  })

  it('RNF-MSH-01 at the daily credit cap the piece stays a box and Meshy is not asked', async () => {
    const { deps, state, events, emit } = setup([], undefined, { creditsPerDay: 4 })
    expect(await requestPiece(deps, emit, placed())).toBeNull()
    expect(state.tasks).toHaveLength(0)
    expect(state.assets.size).toBe(0)
    expect(statuses(events)).toEqual(['skipped:cap'])
  })
})

describe('RF-MSH-01 runMeshyAsset', () => {
  it('RF-MSH-01 starts the task, waits while Meshy works, imports the model and queues the rebuild', async () => {
    const glb = await boxGlb({ w: 3, d: 1.5, height: 4 })
    const { deps, state, calls, events, emit, tick } = setup([task('IN_PROGRESS'), task('SUCCEEDED')], glb)
    const payload = await requestPiece(deps, emit, placed())
    const j = job({ ...payload })

    expect(await run(j, deps, emit)).toBe('defer')
    expect(calls.created[0]).toContain('Reclining Chac Mool stone statue')
    expect(state.tasks[0]).toMatchObject({ status: 'running', meshy_task_id: 'meshy-1' })
    tick(10_000)
    expect(await run(j, deps, emit)).toBe('defer')
    tick(10_000)
    expect(await run(j, deps, emit)).toBe('done')

    expect(state.raw.has('task-1.glb')).toBe(true)
    const file = state.files.get('meshy/reclining_chac_mool_stone_statue.glb')
    expect(file).toBeDefined()
    const model = await new NodeIO().readBinary(file!)
    const { min, max } = getBounds(model.getRoot().getDefaultScene()!)
    expect(min[1]).toBeCloseTo(0)
    expect(max[0] - min[0]).toBeLessThanOrEqual(2)
    expect(max[1] - min[1]).toBeLessThanOrEqual(1.2001)
    expect(model.getRoot().listTextures()).toHaveLength(0)
    expect(state.assets.get('meshy/reclining_chac_mool_stone_statue')).toMatchObject({ tags: ['maya', 'meshy', 'statue'] })
    expect(state.assets.get('meshy/reclining_chac_mool_stone_statue')!.tri_count).toBeGreaterThan(0)
    expect(state.tasks[0]).toMatchObject({ status: 'succeeded', credits: 5 })
    expect(state.jobs).toEqual([{ kind: 'rebuild', sceneId: 'scene-1', payload: { reason: 'meshy', asset_id: 'meshy/reclining_chac_mool_stone_statue', label: 'Chac Mool' } }])
    expect(statuses(events)).toEqual(['requested', 'ready'])
  })

  it('RF-MSH-01 a failed Meshy task leaves the box: the catalog row goes and no rebuild is queued', async () => {
    const { deps, state, events, emit } = setup([task('FAILED', { error: 'moderation' })])
    const j = job({ ...(await requestPiece(deps, emit, placed())) })
    expect(await run(j, deps, emit)).toBe('defer')
    expect(await run(j, deps, emit)).toBe('done')
    expect(state.tasks[0]?.status).toBe('failed')
    expect(state.assets.size).toBe(0)
    expect(state.jobs).toEqual([])
    expect(statuses(events)).toEqual(['requested', 'skipped:failed'])
  })

  it('RF-MSH-01 a network error waits and tries again; no credits gives up at once', async () => {
    const { deps, state, events, emit } = setup([new MeshyError('timeout', false), new MeshyError('402', true)])
    const j = job({ ...(await requestPiece(deps, emit, placed())) })
    await run(j, deps, emit)
    expect(await run(j, deps, emit)).toBe('defer')
    expect(await run(j, deps, emit)).toBe('done')
    expect(state.tasks[0]?.status).toBe('failed')
    expect(statuses(events)).toEqual(['requested', 'skipped:failed'])
  })

  it('RNF-MSH-01 after the deadline the piece stays a box', async () => {
    const { deps, state, events, emit, tick } = setup([task('IN_PROGRESS')])
    const j = job({ ...(await requestPiece(deps, emit, placed())) })
    await run(j, deps, emit)
    tick(MESHY_DEADLINE_MS + 1)
    expect(await run(j, deps, emit)).toBe('done')
    expect(state.tasks[0]?.status).toBe('failed')
    expect(statuses(events)).toEqual(['requested', 'skipped:timeout'])
  })

  it('RF-MSH-01 a second scene with the same piece waits for the same task and gets its own rebuild', async () => {
    const glb = await boxGlb({ w: 1, d: 1, height: 1 })
    const { deps, state, calls, emit } = setup([task('SUCCEEDED')], glb)
    const first = job({ ...(await requestPiece(deps, emit, placed())) })
    const again = { ...placed(), isNew: false }
    const second = { ...job({ ...(await requestPiece(deps, emit, again)) }), id: 'job-2', scene_id: 'scene-2' }
    await run(first, deps, emit)
    await run(first, deps, emit)
    expect(await run(second, deps, emit)).toBe('done')
    expect(calls.created).toHaveLength(1)
    expect(state.jobs.map((x) => x.sceneId)).toEqual(['scene-1', 'scene-2'])
  })

  it('RF-MSH-01 without Meshy deps or with a bad payload the job ends quietly', async () => {
    const { events, emit } = setup([])
    await runMeshyAsset(job({}), undefined, emit)
    expect(statuses(events)).toEqual(['skipped:error'])
  })
})

describe('RF-MSH-01 never pay twice, never fail the scene', () => {
  it('RF-MSH-01 a create with no answer is not sent again: the piece stays a box', async () => {
    const { deps, state, calls, events, emit } = setup([], undefined, { createErrors: [new MeshyError('did not answer', false)] })
    const j = job({ ...(await requestPiece(deps, emit, placed())) })
    expect(await run(j, deps, emit)).toBe('done')
    expect(await run(j, deps, emit)).toBe('done')
    expect(calls.created).toHaveLength(1)
    expect(state.tasks[0]?.status).toBe('failed')
    expect(statuses(events)).toEqual(['requested', 'skipped:error', 'skipped:failed'])
  })

  it('RF-MSH-01 a create refused with 429 was not charged, so it is tried again later', async () => {
    const { deps, state, calls, emit } = setup([], undefined, { createErrors: [new MeshyError('rate limit', false, 429)] })
    const j = job({ ...(await requestPiece(deps, emit, placed())) })
    expect(await run(j, deps, emit)).toBe('defer')
    expect(state.tasks[0]?.status).toBe('pending')
    expect(await run(j, deps, emit)).toBe('defer')
    expect(calls.created).toHaveLength(2)
    expect(state.tasks[0]).toMatchObject({ status: 'running', meshy_task_id: 'meshy-2' })
  })

  it('RF-MSH-01 a store error after Meshy delivered waits and retries, without a second Meshy task', async () => {
    const glb = await boxGlb({ w: 1, d: 1, height: 1 })
    const { deps, state, calls, events, emit } = setup([task('SUCCEEDED'), task('SUCCEEDED')], glb)
    const j = job({ ...(await requestPiece(deps, emit, placed())) })
    await run(j, deps, emit)
    const upload = deps.store.uploadAsset
    let failures = 1
    deps.store.uploadAsset = async (path, bytes) => {
      if (failures-- > 0) throw new Error('storage is down')
      return upload(path, bytes)
    }
    expect(await run(j, deps, emit)).toBe('defer')
    expect(state.tasks[0]?.status).toBe('running')
    expect(state.assets.has('meshy/reclining_chac_mool_stone_statue')).toBe(true)
    expect(await run(j, deps, emit)).toBe('done')
    expect(calls.created).toHaveLength(1)
    expect(state.tasks[0]?.status).toBe('succeeded')
    expect(statuses(events)).toEqual(['requested', 'ready'])
  })

  it('RF-MSH-01 a run cut while creating the task gives up instead of creating another', async () => {
    const { deps, state, calls, emit } = setup([])
    const j = job({ ...(await requestPiece(deps, emit, placed())) })
    state.tasks[0]!.status = 'running'
    expect(await run(j, deps, emit)).toBe('done')
    expect(calls.created).toHaveLength(0)
    expect(state.tasks[0]?.status).toBe('failed')
  })

  it('RNF-MSH-01 a model that cannot be imported still counts its credits for the day', async () => {
    const { deps, state, emit } = setup([task('SUCCEEDED')], new Uint8Array([1, 2, 3]))
    const j = job({ ...(await requestPiece(deps, emit, placed())) })
    await run(j, deps, emit)
    expect(await run(j, deps, emit)).toBe('done')
    expect(state.tasks[0]).toMatchObject({ status: 'failed', credits: 5 })
    expect(await deps.store.meshyCreditsSince(new Date(0), 5)).toBe(5)
  })
})

describe('RF-MSH-01 the catalog row comes before the task', () => {
  it('RF-MSH-01 the task can reference the piece (foreign key), and a failed reservation leaves no row behind', async () => {
    const { deps, state, emit } = setup([])
    expect(await requestPiece(deps, emit, placed())).not.toBeNull()
    expect(state.tasks[0]?.asset_id).toBe('meshy/reclining_chac_mool_stone_statue')

    const other = setup([])
    other.deps.store.claimMeshyTask = async () => {
      throw new Error('database down')
    }
    await expect(requestPiece(other.deps, other.emit, placed())).rejects.toThrow('database down')
    expect(other.state.assets.size).toBe(0)
  })
})
