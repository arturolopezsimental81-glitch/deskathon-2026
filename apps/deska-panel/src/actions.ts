// The agent actions of the `zene-scenes` panel (ADR-0006) and its panel.json.
// Schemas follow Deska's limits (https://deska.dev/docs/panel-mcp): every string has maxLength,
// every array maxItems, depth 4 at most, 32 properties per object. Walls go flat ({x1, z1, x2, z2})
// so the depth stays within 4.

import { LIMITS } from '@zene/scene-core'

type Schema = Record<string, unknown>

const str = (maxLength: number, description?: string): Schema => ({ type: 'string', maxLength, ...(description ? { description } : {}) })
const int = (minimum: number, maximum: number, description?: string): Schema => ({ type: 'integer', minimum, maximum, ...(description ? { description } : {}) })
const num = (minimum: number, maximum: number, description?: string): Schema => ({ type: 'number', minimum, maximum, ...(description ? { description } : {}) })
const obj = (properties: Record<string, Schema>, required: string[] = []): Schema => ({ type: 'object', properties, ...(required.length ? { required } : {}) })
const arr = (items: Schema, maxItems: number, description?: string): Schema => ({ type: 'array', items, maxItems, ...(description ? { description } : {}) })

export const SCENE_ID_MAX = 64
export const SHARE_URL_MAX = 300
export const MAX_ISSUES = 50
export const VIEWS = ['overview', 'first_person', 'top'] as const
export type View = (typeof VIEWS)[number]

const sceneId = str(SCENE_ID_MAX, 'Id of the scene from `npx @rekdev/zene create --json`. Omit for the latest one.')

const objectItem = obj(
  {
    asset: str(LIMITS.asset, 'Catalog id, for example kenney/altar_01'),
    x: int(0, LIMITS.maxCells, 'Cell of the lower corner'),
    z: int(0, LIMITS.maxCells),
    y: num(0, 50, 'Height in meters, above 0 only when resting on another object'),
    rot: int(0, 270, '0, 90, 180 or 270'),
    scale: num(0.25, 4),
  },
  ['asset', 'x', 'z', 'y', 'rot', 'scale'],
)

const wallItem = obj({ x1: int(0, LIMITS.maxCells), z1: int(0, LIMITS.maxCells), x2: int(0, LIMITS.maxCells), z2: int(0, LIMITS.maxCells) }, ['x1', 'z1', 'x2', 'z2'])

/** The SceneDoc fields an agent sends, as printed by `npx @rekdev/zene create --json`. */
const docFields = {
  title: str(LIMITS.title),
  prompt: str(LIMITS.prompt, 'What the person asked for'),
  share_url: str(SHARE_URL_MAX, 'Link to walk the scene and see it in AR'),
  grid: obj({ w: int(2, LIMITS.maxCells), d: int(2, LIMITS.maxCells) }, ['w', 'd']),
  entrance: obj({ x: int(0, LIMITS.maxCells), z: int(0, LIMITS.maxCells), side: { type: 'string', enum: ['n', 's', 'e', 'w'], maxLength: 1 } }, ['x', 'z', 'side']),
  walls: arr(wallItem, LIMITS.walls),
  objects: arr(objectItem, LIMITS.objects),
}

const readError = str(40, 'not_found when there is no such scene')

// `objects` goes as text ("0,1"): a nested list would make the output 5 levels deep.
const issueItem = obj({
  type: str(40),
  objects: str(400, 'Indexes in objects, comma separated'),
  message: str(300),
})

export interface ActionDef {
  name: string
  description: string
  kind: 'read' | 'write'
  input: Schema
  output?: Schema
}

export const ACTIONS: ActionDef[] = [
  {
    name: 'create_scene',
    description:
      'Saves a scene made with `npx @rekdev/zene create "<place>" --json` and shows it in the panel. Pass the JSON fields as they come. Answers the scene id as revision.',
    kind: 'write',
    input: obj({ scene_id: sceneId, version: int(1, 10_000), ...docFields }, ['title', 'prompt', 'share_url', 'grid', 'entrance', 'walls', 'objects']),
  },
  {
    name: 'edit_scene',
    description:
      'Replaces a saved scene with the output of `npx @rekdev/zene edit <id> "<change>" --json`. version must be newer than the saved one, or it answers conflict.',
    kind: 'write',
    input: obj({ scene_id: sceneId, version: int(1, 10_000), ...docFields }, ['scene_id', 'version', 'objects']),
  },
  {
    name: 'get_scene',
    description: 'Reads a saved scene: title, objects and the problems the validator finds (overlaps, floating objects, blocked entrance).',
    kind: 'read',
    input: obj({ scene_id: sceneId }),
    output: obj({
      scene_id: str(SCENE_ID_MAX),
      version: { type: 'integer' },
      title: str(LIMITS.title),
      prompt: str(LIMITS.prompt),
      share_url: str(SHARE_URL_MAX),
      grid: obj({ w: { type: 'integer' }, d: { type: 'integer' } }),
      objects: arr(objectItem, LIMITS.objects),
      issues: arr(issueItem, MAX_ISSUES),
      error: readError,
    }),
  },
  {
    name: 'get_screenshot',
    description: 'Draws a saved scene and answers the picture. view: overview (three-quarter, default), first_person (from the entrance) or top.',
    kind: 'read',
    input: obj({ scene_id: sceneId, view: { type: 'string', enum: [...VIEWS], maxLength: 12 } }),
    output: obj({ image: { type: 'string', format: 'deska-file', maxLength: 200 }, error: readError }),
  },
  {
    name: 'get_share_link',
    description: 'Answers the link to walk the scene on a phone and see it in AR, with its QR code as a picture.',
    kind: 'read',
    input: obj({ scene_id: sceneId }),
    output: obj({ url: str(SHARE_URL_MAX), qr: { type: 'string', format: 'deska-file', maxLength: 200 }, error: readError }),
  },
]

export const PANEL_ID = 'zene-scenes'

/** panel.json for the folder Deska loads. `agent` rules out network, embeds, account and open-url forever. */
export function panelManifest(version: string) {
  return {
    schema: 1,
    id: PANEL_ID,
    name: 'Zene · Mis escenas',
    version,
    description: 'Escenas 3D de Zene: recórrelas aquí y compártelas con un enlace y un QR.',
    author: 'Claudepeteros Inc.',
    permissions: ['agent', 'clipboard-write'],
    sdk: 8,
    contributes: { panel: { entry: 'index.html', size: { width: 960, height: 720 } } },
    agent: {
      summary: 'Zene 3D scenes: save a scene made with the zene CLI, check it, picture it and share its link and QR.',
      actions: ACTIONS,
    },
  }
}
