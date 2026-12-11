// Pure geometry for the viewer: where walls go and where the walker starts.
// No three.js and no DOM, so it runs (and is tested) in plain Node.

import { CELL_SIZE_M, type SceneDoc } from '@zene/scene-core'

export const WALL_HEIGHT_M = 2.5
export const WALL_THICKNESS_M = 0.2
export const FLOOR_THICKNESS_M = 0.1
export const EYE_HEIGHT_M = 1.6

export interface WallSegment {
  /** Center in meters on the floor plane. */
  cx: number
  cz: number
  length: number
  /** Rotation around Y, in radians, so a box along +X points from `from` to `to`. */
  rotationY: number
}

export function wallSegments(doc: SceneDoc): WallSegment[] {
  const out: WallSegment[] = []
  for (const wall of doc.walls) {
    const x1 = wall.from[0] * CELL_SIZE_M
    const z1 = wall.from[1] * CELL_SIZE_M
    const x2 = wall.to[0] * CELL_SIZE_M
    const z2 = wall.to[1] * CELL_SIZE_M
    const length = Math.hypot(x2 - x1, z2 - z1)
    if (length === 0) continue
    out.push({ cx: (x1 + x2) / 2, cz: (z1 + z2) / 2, length, rotationY: -Math.atan2(z2 - z1, x2 - x1) })
  }
  return out
}

/**
 * Yaw (around Y) that looks from the entrance cell toward the middle of the grid.
 * The meaning of `side` is not fixed in the contract yet, so the position decides.
 * With yaw 0 the camera looks down -Z, as in three.js.
 */
export function yawTowardCenter(doc: SceneDoc): number {
  const dx = doc.grid.w / 2 - (doc.entrance.x + 0.5)
  const dz = doc.grid.d / 2 - (doc.entrance.z + 0.5)
  if (Math.hypot(dx, dz) < 0.01) return 0
  return Math.atan2(-dx, -dz)
}

export interface WalkerPose {
  x: number
  z: number
  yaw: number
  pitch: number
}

/** First-person start: the center of the entrance cell, looking into the scene. */
export function startPose(doc: SceneDoc): WalkerPose {
  return {
    x: (doc.entrance.x + 0.5) * CELL_SIZE_M,
    z: (doc.entrance.z + 0.5) * CELL_SIZE_M,
    yaw: yawTowardCenter(doc),
    pitch: 0,
  }
}

export interface OverviewPose {
  position: [number, number, number]
  target: [number, number, number]
}

/** Three-quarter view from above that fits the whole grid (docs/ui.md, "se ve bien"). */
export function overviewPose(doc: SceneDoc): OverviewPose {
  const w = doc.grid.w * CELL_SIZE_M
  const d = doc.grid.d * CELL_SIZE_M
  const radius = Math.max(w, d)
  return {
    position: [w / 2 + radius * 0.9, radius * 0.95, d / 2 + radius * 1.1],
    target: [w / 2, 0, d / 2],
  }
}

/**
 * The same overview, `factor` times as far from the target: below 1 comes closer, so the scene fills
 * more of a wide frame (the Deska panel uses it).
 */
export function scaleOverview(pose: OverviewPose, factor: number): OverviewPose {
  const [tx, ty, tz] = pose.target
  const [px, py, pz] = pose.position
  return { target: pose.target, position: [tx + (px - tx) * factor, ty + (py - ty) * factor, tz + (pz - tz) * factor] }
}

/** Limits of the free camera in the overview: zoom from close up to 1.5 times the start, never below the floor. */
export interface OrbitLimits {
  minDistance: number
  maxDistance: number
  /** Radians from straight up. Just above the horizon, so the camera cannot go under the floor. */
  maxPolarAngle: number
}

export function orbitLimits(pose: OverviewPose): OrbitLimits {
  const start = Math.hypot(pose.position[0] - pose.target[0], pose.position[1] - pose.target[1], pose.position[2] - pose.target[2])
  return { minDistance: Math.min(2, start / 2), maxDistance: start * 1.5, maxPolarAngle: Math.PI / 2 - 0.05 }
}

/** Everything the camera rig needs: walkable area, first-person start and the overview pose. */
export interface Framing {
  width: number
  depth: number
  start: WalkerPose
  overview: OverviewPose
}

export function framingFromDoc(doc: SceneDoc): Framing {
  return { width: doc.grid.w * CELL_SIZE_M, depth: doc.grid.d * CELL_SIZE_M, start: startPose(doc), overview: overviewPose(doc) }
}

/**
 * Framing for a whole assembled scene (web.glb), from its bounding box in meters.
 * The assembler puts the grid between 0 and w on X and 0 and d on Z, so the box starts near the origin.
 * Without the SceneDoc there is no entrance: the walker starts in the middle of the near (max Z) edge,
 * looking toward -Z.
 */
export function framingFromBox(min: [number, number, number], max: [number, number, number]): Framing {
  const width = Math.max(1, max[0] - Math.min(0, min[0]))
  const depth = Math.max(1, max[2] - Math.min(0, min[2]))
  const radius = Math.max(width, depth)
  return {
    width,
    depth,
    start: { x: width / 2, z: Math.max(0.5, depth - 0.5), yaw: 0, pitch: 0 },
    overview: {
      position: [width / 2 + radius * 0.9, radius * 0.95, depth / 2 + radius * 1.1],
      target: [width / 2, 0, depth / 2],
    },
  }
}
