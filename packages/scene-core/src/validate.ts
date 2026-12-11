// Scene validator: code decides whether something floats, overlaps, leaves the grid or blocks the entrance.
// Issues go back to the model as typed data so it can fix them.

import type { SceneDoc, SceneObject } from './scene-doc.ts'
import { footprintInCells, type Footprint } from './transform.ts'

export type IssueType = 'overlap' | 'floating' | 'out_of_bounds' | 'blocks_entrance' | 'unknown_asset'

export interface Issue {
  type: IssueType
  /** Indexes of the objects involved, in `objects`. */
  objects: number[]
  message: string
}

const SUPPORT_TOLERANCE_M = 0.05

interface Box {
  x0: number
  z0: number
  x1: number
  z1: number
  y0: number
  y1: number
}

function box(o: SceneObject, f: Footprint): Box {
  const { w, d } = footprintInCells(o, f)
  return { x0: o.x, z0: o.z, x1: o.x + w, z1: o.z + d, y0: o.y, y1: o.y + f.height * o.scale }
}

const overlapInPlan = (a: Box, b: Box) => a.x0 < b.x1 && b.x0 < a.x1 && a.z0 < b.z1 && b.z0 < a.z1
const overlapInHeight = (a: Box, b: Box) => a.y0 < b.y1 && b.y0 < a.y1

/** Checks the whole scene. An empty list means it passes. */
export function validateScene(doc: SceneDoc, footprints: ReadonlyMap<string, Footprint>): Issue[] {
  const issues: Issue[] = []
  const boxes: (Box | null)[] = doc.objects.map((o, i) => {
    const f = footprints.get(o.asset)
    if (!f) {
      issues.push({ type: 'unknown_asset', objects: [i], message: `${o.asset} is not in the catalog` })
      return null
    }
    return box(o, f)
  })

  boxes.forEach((c, i) => {
    if (!c) return
    const name = doc.objects[i]?.asset ?? `object ${i}`
    if (c.x1 > doc.grid.w || c.z1 > doc.grid.d) {
      issues.push({ type: 'out_of_bounds', objects: [i], message: `${name} is outside the grid` })
    }
    const { x, z } = doc.entrance
    if (c.y0 < SUPPORT_TOLERANCE_M && x >= c.x0 && x < c.x1 && z >= c.z0 && z < c.z1) {
      issues.push({ type: 'blocks_entrance', objects: [i], message: `${name} blocks the entrance` })
    }
    if (c.y0 > SUPPORT_TOLERANCE_M) {
      const supported = boxes.some(
        (b, j) => j !== i && b !== null && overlapInPlan(c, b) && Math.abs(b.y1 - c.y0) <= SUPPORT_TOLERANCE_M,
      )
      if (!supported) issues.push({ type: 'floating', objects: [i], message: `${name} floats at ${c.y0} m` })
    }
    for (let j = i + 1; j < boxes.length; j++) {
      const b = boxes[j]
      if (b && overlapInPlan(c, b) && overlapInHeight(c, b)) {
        const other = doc.objects[j]?.asset ?? `object ${j}`
        issues.push({ type: 'overlap', objects: [i, j], message: `${name} overlaps ${other}` })
      }
    }
  })
  return issues
}
