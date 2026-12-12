// The job loop (RF-WRK-01, RNF-WRK-01, RNF-WRK-02): one job at a time. A failed job goes back to the
// queue twice more with a short wait; after the third attempt the job and its scene are failed and the
// timeline gets an 'error' event with the reason.

import { DeferJob, MAX_ATTEMPTS } from './job-errors.ts'
import { PermanentJobError } from './run-job.ts'
import type { Job, WorkerStore } from './store.ts'

export { MAX_ATTEMPTS }
export const RETRY_DELAY_MS = 5_000

const errorText = (e: unknown) => (e instanceof Error ? e.message : String(e)).slice(0, 1000)

/** Claims and runs one job. Returns false when the queue had nothing ready. */
export async function processNext(
  store: WorkerStore,
  workerId: string,
  handle: (job: Job) => Promise<void>,
  now: () => number = Date.now,
): Promise<boolean> {
  const job = await store.claimJob(workerId)
  if (!job) return false
  console.log(`Job ${job.id} ${job.kind}, attempt ${job.attempt}`)
  try {
    await handle(job)
    await store.finishJob(job.id)
    console.log(`Job ${job.id} done`)
  } catch (error) {
    if (error instanceof DeferJob) {
      // Waiting is not a failure: the attempt is given back and the scene is never failed for it.
      const runAfter = new Date(now() + error.delayMs)
      if (store.deferJob) await store.deferJob(job.id, runAfter, Math.max(0, job.attempt - 1))
      else await store.retryJob(job.id, error.message, runAfter)
      return true
    }
    const reason = errorText(error)
    const permanent = error instanceof PermanentJobError
    if (!permanent && job.attempt < MAX_ATTEMPTS) {
      console.warn(`Job ${job.id} failed, will retry: ${reason}`)
      await store.retryJob(job.id, reason, new Date(now() + RETRY_DELAY_MS * job.attempt))
    } else {
      console.error(`Job ${job.id} failed for good: ${reason}`)
      await store.failJob(job.id, reason)
      if (job.scene_id) {
        await store.setSceneStatus(job.scene_id, 'failed')
        await store.addEvents(job.id, job.scene_id, [
          { agent: 'planner', kind: 'error', message: reason, data: { attempts: job.attempt, job: job.kind } },
        ])
      }
    }
  }
  return true
}

/** Runs jobs until the signal aborts. Waits `idleMs` when the queue is empty or the database fails. */
export async function workLoop(input: {
  store: WorkerStore
  workerId: string
  handle: (job: Job) => Promise<void>
  signal: AbortSignal
  idleMs?: number
}): Promise<void> {
  const idleMs = input.idleMs ?? 2_000
  while (!input.signal.aborted) {
    let worked = false
    try {
      worked = await processNext(input.store, input.workerId, input.handle)
    } catch (error) {
      console.error('Job loop error:', errorText(error))
    }
    if (!worked) await new Promise((r) => setTimeout(r, idleMs))
  }
}
