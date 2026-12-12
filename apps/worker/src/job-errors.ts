// Signals a job handler can throw to the job loop besides a plain error, and the attempt limit they share.

/** Attempts of a job before it fails for good (RNF-WRK-02). */
export const MAX_ATTEMPTS = 3

/** The job waits on something outside (Meshy): back to the queue after `delayMs`, the attempt not counted. */
export class DeferJob extends Error {
  readonly delayMs: number
  constructor(delayMs: number) {
    super(`Deferred for ${delayMs} ms`)
    this.name = 'DeferJob'
    this.delayMs = delayMs
  }
}
