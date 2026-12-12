// Catalog entries as the agent sees them. The real rows come from the `assets` table (import-assets).

import type { Footprint } from '@zene/scene-core'

export interface CatalogEntry {
  /** Catalog id, for example `kenney/altar_01`. */
  id: string
  /** Display name in the user's language (the `name` column). Used to spot pieces the request names. */
  name?: string
  tags: string[]
  footprint: Footprint
}

/**
 * Compact text summary of the catalog for the cached system block.
 * Sorted and deterministic: any byte change here would invalidate the prompt cache.
 */
export function catalogSummary(entries: readonly CatalogEntry[]): string {
  const lines = [...entries]
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
    .map((e) => {
      const tags = [...e.tags].sort().join(',')
      return `${e.id} | ${e.footprint.w}x${e.footprint.d} cells | ${e.footprint.height} m | ${tags}`
    })
  return ['Catalog (id | footprint w x d | height | tags):', ...lines].join('\n')
}

/** Footprints by asset id, as the validator and the transforms need them. */
export function footprintsOf(entries: readonly CatalogEntry[]): Map<string, Footprint> {
  return new Map(entries.map((e) => [e.id, e.footprint]))
}
