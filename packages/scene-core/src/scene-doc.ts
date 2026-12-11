// SceneDoc contract: shared by the agent, the engine, the web app, the CLI and the Deska panel.
// Sandbox-safe for Deska: no Node APIs, no fetch, no eval.

export const LIMITS = {
  title: 80,
  prompt: 500,
  asset: 80,
  walls: 40,
  objects: 100,
  maxCells: 64,
} as const

export type Side = 'n' | 's' | 'e' | 'w'
export type Rotation = 0 | 90 | 180 | 270

export interface Wall {
  from: [number, number]
  to: [number, number]
}

export interface SceneObject {
  /** Catalog id, for example `kenney/altar_01`. */
  asset: string
  /** Cell of the footprint's lower corner. */
  x: number
  z: number
  /** Height in meters. Greater than 0 only when resting on another object. */
  y: number
  rot: Rotation
  scale: number
}

export interface SceneDoc {
  version: number
  title: string
  prompt: string
  grid: { w: number; d: number }
  entrance: { x: number; z: number; side: Side }
  walls: Wall[]
  objects: SceneObject[]
}

export type ParseResult<T> = { ok: true; value: T } | { ok: false; errors: string[] }

const SIDES: readonly Side[] = ['n', 's', 'e', 'w']
const ROTATIONS: readonly number[] = [0, 90, 180, 270]

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v)

const isInt = (v: unknown, min: number, max: number): v is number =>
  typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max

const isNumber = (v: unknown, min: number, max: number): v is number =>
  typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max

const isText = (v: unknown, max: number, allowEmpty = false): v is string =>
  typeof v === 'string' && v.length <= max && (allowEmpty || v.trim().length > 0)

function parseObject(v: unknown, i: number, errors: string[]): SceneObject | null {
  const where = `objects[${i}]`
  if (!isRecord(v)) {
    errors.push(`${where} is not an object`)
    return null
  }
  const { asset, x, y, z, rot, scale } = v
  const before = errors.length
  if (!isText(asset, LIMITS.asset)) errors.push(`${where}.asset must be text up to ${LIMITS.asset} characters`)
  if (!isInt(x, 0, LIMITS.maxCells)) errors.push(`${where}.x must be an integer cell`)
  if (!isInt(z, 0, LIMITS.maxCells)) errors.push(`${where}.z must be an integer cell`)
  if (!isNumber(y, 0, 50)) errors.push(`${where}.y must be between 0 and 50 meters`)
  if (typeof rot !== 'number' || !ROTATIONS.includes(rot)) errors.push(`${where}.rot must be 0, 90, 180 or 270`)
  if (!isNumber(scale, 0.25, 4)) errors.push(`${where}.scale must be between 0.25 and 4`)
  if (errors.length > before) return null
  return { asset: asset as string, x: x as number, y: y as number, z: z as number, rot: rot as Rotation, scale: scale as number }
}

function parseWall(v: unknown, i: number, errors: string[]): Wall | null {
  const where = `walls[${i}]`
  const isPoint = (p: unknown): p is [number, number] =>
    Array.isArray(p) && p.length === 2 && p.every((n) => isInt(n, 0, LIMITS.maxCells))
  if (!isRecord(v) || !isPoint(v.from) || !isPoint(v.to)) {
    errors.push(`${where} must have from and to as integer [x, z]`)
    return null
  }
  return { from: v.from, to: v.to }
}

/** Parses a SceneDoc from outside (model, CLI, Deska action) and says what is wrong. */
export function parseSceneDoc(input: unknown): ParseResult<SceneDoc> {
  const errors: string[] = []
  if (!isRecord(input)) return { ok: false, errors: ['The scene must be an object'] }
  const { version, title, prompt, grid, entrance, walls, objects } = input

  if (!isInt(version, 1, 10_000)) errors.push('version must be an integer from 1')
  if (!isText(title, LIMITS.title)) errors.push(`title must be text of 1 to ${LIMITS.title} characters`)
  if (!isText(prompt, LIMITS.prompt)) errors.push(`prompt must be text of 1 to ${LIMITS.prompt} characters`)

  const gridOk = isRecord(grid) && isInt(grid.w, 2, LIMITS.maxCells) && isInt(grid.d, 2, LIMITS.maxCells)
  if (!gridOk) errors.push(`grid must have integer w and d from 2 to ${LIMITS.maxCells}`)

  const entranceOk =
    isRecord(entrance) &&
    isInt(entrance.x, 0, LIMITS.maxCells) &&
    isInt(entrance.z, 0, LIMITS.maxCells) &&
    typeof entrance.side === 'string' &&
    (SIDES as readonly string[]).includes(entrance.side)
  if (!entranceOk) errors.push('entrance must have integer x, z and side n, s, e or w')

  const parsedWalls: Wall[] = []
  if (!Array.isArray(walls) || walls.length > LIMITS.walls) {
    errors.push(`walls must be a list of up to ${LIMITS.walls}`)
  } else {
    walls.forEach((w, i) => {
      const wall = parseWall(w, i, errors)
      if (wall) parsedWalls.push(wall)
    })
  }

  const parsedObjects: SceneObject[] = []
  if (!Array.isArray(objects) || objects.length > LIMITS.objects) {
    errors.push(`objects must be a list of up to ${LIMITS.objects}`)
  } else {
    objects.forEach((o, i) => {
      const obj = parseObject(o, i, errors)
      if (obj) parsedObjects.push(obj)
    })
  }

  if (errors.length > 0) return { ok: false, errors }
  const g = grid as { w: number; d: number }
  const e = entrance as { x: number; z: number; side: Side }
  return {
    ok: true,
    value: {
      version: version as number,
      title: title as string,
      prompt: prompt as string,
      grid: { w: g.w, d: g.d },
      entrance: { x: e.x, z: e.z, side: e.side },
      walls: parsedWalls,
      objects: parsedObjects,
    },
  }
}
