// The three real zene scenes the landing shows, with the camera data computed from each .glb's nodes
// (the mockup's build/escenas-3d.json: views, limits, the temple tour and its labels). Names and texts
// live in i18n.ts under `landing.scene.*`, `landing.tour.*` and `landing.tag.*`.

export type SceneKey = 'templo' | 'castillo' | 'museo'
export type ViewKey = 'general' | 'piso' | 'arriba'
export type Vec3 = readonly [number, number, number]

/** Camera goal: `target` in meters, `orbit` as theta and phi in degrees and radius in meters. */
export interface CameraPoint {
  target: Vec3
  orbit: Vec3
}

export interface TourPoint extends CameraPoint {
  id: 'entrance' | 'plaza' | 'stairs' | 'top'
}

export interface SceneTag {
  id: 'pyramid' | 'altar' | 'stela'
  position: Vec3
  normal: Vec3
  size: string
  /** Which side of the anchor the card goes, and how long its line is, so tags do not overlap. */
  side: 'left' | 'right'
  line: number
  corrected?: boolean
}

export interface CameraLimits {
  rmin: number
  rmax: number
  phiMin: number
  phiMax: number
}

export interface LandingScene {
  key: SceneKey
  slug: string
  webGlb: string
  poster: string
  thumb: string
  limits: CameraLimits
  views: Record<ViewKey, CameraPoint>
  tour: readonly TourPoint[]
  tags: readonly SceneTag[]
}

const STORAGE = 'https://xkeamfdagjgrgihvumrt.supabase.co/storage/v1/object/public/scenes'
const glb = (sceneId: string, file: 'web' | 'ar') => `${STORAGE}/${sceneId}/v1/${file}.glb`

/** Field of view of the hero viewer, fixed so zoom only changes the distance. */
export const HERO_FOV = 32
export const VIEW_KEYS: readonly ViewKey[] = ['general', 'piso', 'arriba']
export const SCENE_KEYS: readonly SceneKey[] = ['templo', 'castillo', 'museo']

const TEMPLE_ID = '0c6c8112-8987-474b-948a-eb173f0af222'

export const SCENES: Record<SceneKey, LandingScene> = {
  templo: {
    key: 'templo',
    slug: 'pffxi2w8',
    webGlb: glb(TEMPLE_ID, 'web'),
    poster: '/landing/poster-templo.png',
    thumb: '/landing/thumb-templo.png',
    limits: { rmin: 12.1, rmax: 50.3, phiMin: 8, phiMax: 86 },
    views: {
      general: { target: [10.05, 3.5, 12.52], orbit: [-30, 60, 40.2] },
      piso: { target: [10.05, 3.59, 10.02], orbit: [12, 84, 24.9] },
      arriba: { target: [10.05, 0, 10.02], orbit: [0, 10, 47.4] },
    },
    tour: [
      { id: 'entrance', target: [10, 0.05, 14], orbit: [0, 74, 14.2] },
      { id: 'plaza', target: [10, 0.88, 12.92], orbit: [35, 58, 14.9] },
      { id: 'stairs', target: [10, 3, 7], orbit: [-10, 66, 13.6] },
      { id: 'top', target: [10, 7.98, 3], orbit: [-40, 38, 12.7] },
    ],
    tags: [
      { id: 'pyramid', size: '8.0 × 6.0 × 8.0 m', position: [12, 4, 5], normal: [0.389, 0.874, 0.291], side: 'right', line: 48 },
      { id: 'altar', size: '2.1 × 1.3 × 1.0 m', position: [10, 0.98, 13], normal: [0, 0.857, 0.514], side: 'right', line: 24 },
      { id: 'stela', size: '0.6 × 0.6 × 1.8 m', position: [6.5, 1.75, 12.5], normal: [-0.703, 0.514, 0.492], side: 'left', line: 24, corrected: true },
    ],
  },
  castillo: {
    key: 'castillo',
    slug: 'eval-5ad15670',
    webGlb: glb('012fbc8b-d162-4c37-b804-7e38ea32dcae', 'web'),
    poster: '/landing/poster-castillo.png',
    thumb: '/landing/thumb-castillo.png',
    limits: { rmin: 10.3, rmax: 43.1, phiMin: 8, phiMax: 86 },
    views: {
      general: { target: [10, 1.57, 12.5], orbit: [-30, 60, 34.5] },
      piso: { target: [10, 1.57, 10], orbit: [12, 84, 21.4] },
      arriba: { target: [10, 0, 10], orbit: [0, 10, 40.7] },
    },
    tour: [],
    tags: [],
  },
  museo: {
    key: 'museo',
    slug: 'eval-63fadc09',
    webGlb: glb('84ffd8fc-fb47-46ba-9f5e-f5ce0f73608b', 'web'),
    poster: '/landing/poster-museo.png',
    thumb: '/landing/thumb-museo.png',
    limits: { rmin: 6.9, rmax: 28.6, phiMin: 8, phiMax: 86 },
    views: {
      general: { target: [7, 1, 8.5], orbit: [-30, 60, 22.9] },
      piso: { target: [7, 1, 6], orbit: [12, 84, 14.2] },
      arriba: { target: [7, 0, 6], orbit: [0, 10, 27] },
    },
    tour: [],
    tags: [],
  },
}

/** The temple at table scale (no floor) for «Ponlo en tu mesa» and the real AR page. */
export const TABLE = {
  arGlb: glb(TEMPLE_ID, 'ar'),
  /** Width, depth and height in centimeters at 100 %. */
  cm: [48, 48, 27] as const,
  target: [0, 0.3, 0] as Vec3,
  radius: 1.36,
  minScale: 50,
  maxScale: 150,
  step: 10,
} as const

export const AR_URL = `https://zene.pluver.com/ar/${SCENES.templo.slug}`
export const SHARE_URL = `https://zene.pluver.com/s/${SCENES.templo.slug}`
export const REPO_URL = 'https://github.com/arturolopezsimental81-glitch/deskathon-2026'

export const formatOrbit = (o: Vec3) => `${o[0]}deg ${o[1]}deg ${o[2]}m`
export const formatTarget = (t: Vec3) => `${t[0]}m ${t[1]}m ${t[2]}m`

/** min-camera-orbit and max-camera-orbit: never under the floor, never inside the pyramid or lost in the void. */
export function orbitLimits(l: CameraLimits) {
  return { min: `auto ${l.phiMin}deg ${l.rmin}m`, max: `auto ${l.phiMax}deg ${l.rmax}m` }
}

/** The theta closest to `currentDeg` that looks the same as `targetDeg`, so the camera takes the short way. */
export function nearestTheta(targetDeg: number, currentDeg: number): number {
  return Number((targetDeg + 360 * Math.round((currentDeg - targetDeg) / 360)).toFixed(2))
}

/** The next tour stop, or null when the tour is over. */
export function nextTourIndex(current: number, total: number): number | null {
  const next = current + 1
  return next < total ? next : null
}

/**
 * The table camera for a size in percent. Instead of model-viewer's `scale` (4.4 throws when it changes
 * after load) the world is scaled the other way: target and distance divided by s give the same image.
 */
export function tableCamera(percent: number) {
  const s = percent / 100
  return {
    radius: Number((TABLE.radius / s).toFixed(3)),
    target: TABLE.target.map((v) => Number((v / s).toFixed(4))) as unknown as Vec3,
  }
}

/** Width and depth on the table, in whole centimeters, for a size in percent. */
export function tableSize(percent: number) {
  const s = percent / 100
  return { w: Math.round(TABLE.cm[0] * s), d: Math.round(TABLE.cm[1] * s) }
}
