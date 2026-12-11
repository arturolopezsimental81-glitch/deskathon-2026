// First-person movement as a pure function (RF-VIS-01). The component feeds it the
// keys held and the drag deltas; tests feed it numbers.

import type { WalkerPose } from './layout.ts'

export const WALK_SPEED_MPS = 2.2
export const LOOK_SPEED_RAD_PER_PX = 0.005
const MAX_PITCH = Math.PI / 2 - 0.05

export interface WalkInput {
  /** -1 back, 0 stand, 1 forward. */
  forward: number
  /** -1 left, 0 stand, 1 right. */
  strafe: number
  /** Pointer drag since the last step, in pixels. */
  lookDx: number
  lookDy: number
}

export interface WalkBounds {
  width: number
  depth: number
}

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))

export function stepWalker(pose: WalkerPose, input: WalkInput, dtSeconds: number, bounds: WalkBounds): WalkerPose {
  const yaw = pose.yaw - input.lookDx * LOOK_SPEED_RAD_PER_PX
  const pitch = clamp(pose.pitch - input.lookDy * LOOK_SPEED_RAD_PER_PX, -MAX_PITCH, MAX_PITCH)
  // Keep diagonal movement from being faster than straight movement.
  const len = Math.hypot(input.forward, input.strafe)
  const f = len > 1 ? input.forward / len : input.forward
  const s = len > 1 ? input.strafe / len : input.strafe
  const dist = WALK_SPEED_MPS * dtSeconds
  // yaw 0 looks down -Z; positive yaw turns left.
  const dirX = -Math.sin(yaw)
  const dirZ = -Math.cos(yaw)
  const rightX = Math.cos(yaw)
  const rightZ = -Math.sin(yaw)
  return {
    x: clamp(pose.x + (dirX * f + rightX * s) * dist, 0.2, bounds.width - 0.2),
    z: clamp(pose.z + (dirZ * f + rightZ * s) * dist, 0.2, bounds.depth - 0.2),
    yaw,
    pitch,
  }
}
