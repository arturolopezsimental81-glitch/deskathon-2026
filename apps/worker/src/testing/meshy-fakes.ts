// Test doubles for the Meshy step: an in-memory MeshyStore and a scripted MeshyClient. Only tests use them.

import { NodeIO } from '@gltf-transform/core'
import type { Footprint } from '@zene/scene-core'
import { MeshyError, type MeshyClient, type MeshyTask } from '../meshy-client.ts'
import { boxAsset } from '../placeholder.ts'
import type { JobKind, MeshyAssetRow, MeshyStore, MeshyTaskRow } from '../store.ts'

export function memoryMeshyStore(now: () => number = Date.now) {
  const state = {
    tasks: [] as (MeshyTaskRow & { created_at: number })[],
    assets: new Map<string, MeshyAssetRow>(),
    files: new Map<string, Uint8Array>(),
    raw: new Map<string, Uint8Array>(),
    jobs: [] as { kind: JobKind; sceneId: string; payload: Record<string, unknown> }[],
  }
  const store: MeshyStore = {
    async enqueueJob(kind, sceneId, payload) {
      state.jobs.push({ kind, sceneId, payload })
    },
    async getMeshyTask(promptNorm) {
      const t = state.tasks.find((x) => x.prompt_norm === promptNorm)
      return t ? { ...t } : null
    },
    async claimMeshyTask(promptNorm, assetId) {
      // Like the real table: meshy_tasks.asset_id references assets.id.
      if (!state.assets.has(assetId)) throw new Error('insert or update on table "meshy_tasks" violates foreign key constraint')
      const existing = state.tasks.find((x) => x.prompt_norm === promptNorm)
      if (existing && existing.status !== 'failed') return { ...existing }
      if (existing) {
        Object.assign(existing, { status: 'pending', meshy_task_id: null, credits: null, asset_id: assetId, created_at: now() })
        return { ...existing }
      }
      const row = { id: `task-${state.tasks.length + 1}`, meshy_task_id: null, prompt_norm: promptNorm, status: 'pending' as const, asset_id: assetId, credits: null, created_at: now() }
      state.tasks.push(row)
      return { ...row }
    },
    async updateMeshyTask(id, patch) {
      const t = state.tasks.find((x) => x.id === id)
      if (t) Object.assign(t, patch)
    },
    async meshyCreditsSince(since, perPiece) {
      return state.tasks
        .filter((t) => t.created_at >= since.getTime())
        .reduce((s, t) => s + (t.status === 'failed' ? (t.credits ?? 0) : (t.credits ?? perPiece)), 0)
    },
    async saveAsset(row) {
      state.assets.set(row.id, row)
    },
    async deleteAsset(id) {
      state.assets.delete(id)
    },
    async uploadAsset(path, bytes) {
      state.files.set(path, bytes)
    },
    async uploadRaw(path, bytes) {
      state.raw.set(path, bytes)
    },
  }
  return { store, state }
}

/** A .glb with one box of the given size in meters, as Meshy would send a model. */
export async function boxGlb(size: Footprint): Promise<Uint8Array> {
  return new NodeIO().writeBinary(boxAsset('meshy-test', size))
}

/** A client that answers getTask with the given steps in order (an Error is thrown). */
export function fakeMeshyClient(steps: (MeshyTask | Error)[], glb: Uint8Array = new Uint8Array(), createErrors: Error[] = []) {
  const calls = { created: [] as string[], polled: 0, downloaded: 0 }
  const client: MeshyClient = {
    async createTask(prompt) {
      calls.created.push(prompt)
      const failure = createErrors.shift()
      if (failure) throw failure
      return `meshy-${calls.created.length}`
    },
    async getTask() {
      calls.polled += 1
      const step = steps.shift()
      if (!step) throw new MeshyError('no more steps', false)
      if (step instanceof Error) throw step
      return step
    },
    async download() {
      calls.downloaded += 1
      return glb
    },
    pollDelayMs: () => 10_000,
  }
  return { client, calls }
}

export const task = (status: MeshyTask['status'], extra: Partial<MeshyTask> = {}): MeshyTask => ({
  status,
  progress: status === 'SUCCEEDED' ? 100 : 40,
  glbUrl: status === 'SUCCEEDED' ? 'https://assets.meshy.ai/x/model.glb' : null,
  credits: status === 'SUCCEEDED' ? 5 : null,
  error: null,
  ...extra,
})
