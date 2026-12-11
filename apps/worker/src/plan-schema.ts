// JSON schema for the planner's structured output. Numeric and length limits are not allowed
// in structured outputs, so parseSceneDoc checks them after the answer arrives.

const point = { type: 'array', items: { type: 'integer' } } as const

/** One scene object. Shared by the planner and the fixer. */
export const OBJECT_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['asset', 'x', 'y', 'z', 'rot', 'scale'],
  properties: {
    asset: { type: 'string' },
    x: { type: 'integer' },
    y: { type: 'number' },
    z: { type: 'integer' },
    rot: { type: 'integer', enum: [0, 90, 180, 270] },
    scale: { type: 'number' },
  },
} as const

export const PLAN_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['reply', 'title', 'grid', 'entrance', 'walls', 'objects'],
  properties: {
    reply: { type: 'string' },
    title: { type: 'string' },
    grid: {
      type: 'object',
      additionalProperties: false,
      required: ['w', 'd'],
      properties: { w: { type: 'integer' }, d: { type: 'integer' } },
    },
    entrance: {
      type: 'object',
      additionalProperties: false,
      required: ['x', 'z', 'side'],
      properties: {
        x: { type: 'integer' },
        z: { type: 'integer' },
        side: { type: 'string', enum: ['n', 's', 'e', 'w'] },
      },
    },
    walls: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['from', 'to'],
        properties: { from: point, to: point },
      },
    },
    objects: {
      type: 'array',
      items: OBJECT_SCHEMA,
    },
  },
} as const
