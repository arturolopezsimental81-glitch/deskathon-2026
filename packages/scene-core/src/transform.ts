// From cells to meters: the model picks cell, rotation and scale; this computes the exact position.
// The viewer, the .glb assembler and the Deska panel all use this same computation.
//
// Conventions:
// - One cell is CELL_SIZE_M meters. The origin is the corner of cell (0, 0) at floor level.
// - X grows with the grid's `x` and Z grows with `z`. Y is height.
// - Every catalog asset has its origin at the center of its base (import-assets leaves it that way).
// - Rotation is around Y, in radians, as in three.js and glTF.

import type { SceneDoc, SceneObject } from './scene-doc.ts'

/** Meters per grid cell. */
export const CELL_SIZE_M = 1

/** Footprint of a catalog asset in cells, and its height in meters, at scale 1. */
export interface Footprint {
  w: number
  d: number
  height: number
}

/** Cells an object covers with its rotation and scale. Never less than one per side. */
export function footprintInCells(o: SceneObject, f: Footprint): { w: number; d: number } {
  const turned = o.rot === 90 || o.rot === 270
  return {
    w: Math.max(1, Math.ceil((turned ? f.d : f.w) * o.scale)),
    d: Math.max(1, Math.ceil((turned ? f.w : f.d) * o.scale)),
  }
}

export interface Transform {
  /** Index of the object in `doc.objects`. */
  index: number
  asset: string
  /** Center of the base in meters: [x, y, z]. */
  position: [number, number, number]
  /** Rotation around Y in radians. */
  rotationY: number
  scale: number
  /** Covered cells: from x0 to x1 and z0 to z1, excluding x1 and z1. */
  cells: { x0: number; z0: number; x1: number; z1: number }
}

/**
 * Computes the exact position of every object. Assets missing from the catalog are skipped:
 * the validator already reports them as `unknown_asset`.
 */
export function computeTransforms(doc: SceneDoc, footprints: ReadonlyMap<string, Footprint>): Transform[] {
  const result: Transform[] = []
  doc.objects.forEach((o, index) => {
    const f = footprints.get(o.asset)
    if (!f) return
    const { w, d } = footprintInCells(o, f)
    result.push({
      index,
      asset: o.asset,
      position: [(o.x + w / 2) * CELL_SIZE_M, o.y, (o.z + d / 2) * CELL_SIZE_M],
      rotationY: (o.rot * Math.PI) / 180,
      scale: o.scale,
      cells: { x0: o.x, z0: o.z, x1: o.x + w, z1: o.z + d },
    })
  })
  return result
}
