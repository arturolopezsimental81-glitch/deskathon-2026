// W-2 (RF-WRK-02): the editor saves one capture of each ready version, taken by the viewer itself
// (there is no headless renderer). A 409 stale_version means a newer version exists: nothing to do.

import type { ApiResult } from './api.ts'

export type SaveScreenshot = (version: number, image: string) => Promise<ApiResult<{ screenshot: string }>>

/**
 * Returns `capture(version, take)`. It calls `take()` and saves the image at most once per version,
 * even if the viewer reports ready several times. A failed save (other than stale) can be retried.
 */
export function createCapturer(save: SaveScreenshot) {
  const done = new Set<number>()
  const inFlight = new Set<number>()
  return async function capture(version: number, take: () => string | null): Promise<'saved' | 'skipped' | 'stale' | 'failed'> {
    if (done.has(version) || inFlight.has(version)) return 'skipped'
    const image = take()
    if (!image) return 'failed'
    inFlight.add(version)
    try {
      const r = await save(version, image)
      if (r.ok) {
        done.add(version)
        return 'saved'
      }
      if (r.status === 409 && r.error === 'stale_version') {
        done.add(version)
        return 'stale'
      }
      return 'failed'
    } finally {
      inFlight.delete(version)
    }
  }
}
