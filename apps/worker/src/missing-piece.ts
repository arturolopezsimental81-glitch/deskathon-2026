// RF-MSH-01: the one piece of a scene that the catalog does not have (a Chac Mool in a Maya temple).
// The planner describes it in `missing_piece`; code places it as a catalog entry `meshy/<slug>` with
// the planned footprint, so the validator and the assembler treat it like any asset and it shows as a
// box until Meshy delivers the model. Only used when Meshy is on (MESHY_ACTIVO=true).

import type { Footprint, SceneDoc } from '@zene/scene-core'
import type { CatalogEntry } from './catalog.ts'

export interface MissingPiece {
  /** English description for the 3D generator: what it is and its material. */
  name: string
  /** Short name in the user's language, for the timeline. */
  label: string
  tags: string[]
  footprint: Footprint
  x: number
  z: number
  rot: 0 | 90 | 180 | 270
  /** Solid color #rrggbb, so the piece matches the flat colors of the catalog. */
  color: string
}

/** A missing piece once placed in the scene. */
export interface PlacedPiece extends MissingPiece {
  assetId: string
  /** Normalized name: one Meshy model per name (unique key of `meshy_tasks`). */
  promptNorm: string
  /** False when the catalog already had this piece (made for an earlier scene). */
  isNew: boolean
}

export const MESHY_PACK = 'meshy'
const MAX_CELLS = 6
const MIN_HEIGHT_M = 0.2
const MAX_HEIGHT_M = 8
const COLOR = /^#[0-9a-f]{6}$/i

/** JSON schema of `missing_piece` for the planner's structured output: null or one piece. */
export const MISSING_PIECE_SCHEMA = {
  anyOf: [
    { type: 'null' },
    {
      type: 'object',
      additionalProperties: false,
      required: ['name', 'label', 'tags', 'w', 'd', 'height', 'x', 'z', 'rot', 'color'],
      properties: {
        name: { type: 'string' },
        label: { type: 'string' },
        tags: { type: 'array', items: { type: 'string' } },
        w: { type: 'integer' },
        d: { type: 'integer' },
        height: { type: 'number' },
        x: { type: 'integer' },
        z: { type: 'integer' },
        rot: { type: 'integer', enum: [0, 90, 180, 270] },
        color: { type: 'string' },
      },
    },
  ],
} as const

export const MISSING_PIECE_PROMPT = `

Missing piece (optional):
- If the place has one signature piece that people would expect and nothing in the catalog is close (for example a Chac Mool statue in a Maya temple), describe it in missing_piece instead of faking it with other assets. A 3D generator makes it in a few minutes; until then it shows as a box.
- Use at most one, only for an important piece, and set missing_piece to null when the catalog has something that works.
- Catalog ids that start with meshy/ are pieces made this way before. Use them like any other asset.
- Do not add the missing piece to objects. Give its cell (x, z) on the floor, rot, its footprint w and d in cells (1 to 6), its height in meters, one solid color #rrggbb, name in English (what it is and its material, at most 12 words), label in the user's language (at most 4 words) and 2 to 5 English tags. Keep its cells free of other objects.`

/** Lowercase, single spaces, no symbols at the ends. The unique key of a Meshy model. */
export function normalizePrompt(name: string): string {
  return name
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/**
 * Meshy pieces of the catalog that the request names by their display name, as whole words
 * (RF-MSH-01). Kenney names are generic (fuente, banca) and stay out: only pieces made for a
 * request before can be named this way.
 */
export function namedPieces(prompt: string, catalog: readonly CatalogEntry[]): CatalogEntry[] {
  const text = ` ${normalizePrompt(prompt)} `
  return catalog.filter((e) => {
    if (!e.id.startsWith(`${MESHY_PACK}/`) || !e.name) return false
    const name = normalizePrompt(e.name)
    return name !== '' && text.includes(` ${name} `)
  })
}

/** Catalog id for a normalized name, for example `meshy/reclining_chac_mool_stone_statue`. */
export function assetIdFor(promptNorm: string): string {
  const slug = promptNorm.replaceAll(' ', '_').slice(0, 48).replace(/_+$/, '')
  return `${MESHY_PACK}/${slug}`
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const isInt = (v: unknown, min: number, max: number): v is number => Number.isInteger(v) && (v as number) >= min && (v as number) <= max

/** Reads `missing_piece` from the planner's answer. Null when absent or invalid (the scene goes on without it). */
export function readMissingPiece(raw: unknown): MissingPiece | null {
  if (!isRecord(raw)) return null
  const { name, label, tags, w, d, height, x, z, rot, color } = raw
  if (typeof name !== 'string' || typeof label !== 'string' || typeof color !== 'string') return null
  const cleanName = name.trim().slice(0, 160)
  if (normalizePrompt(cleanName).length < 3 || label.trim() === '' || !COLOR.test(color)) return null
  if (!isInt(w, 1, MAX_CELLS) || !isInt(d, 1, MAX_CELLS) || !isInt(x, 0, 200) || !isInt(z, 0, 200)) return null
  if (typeof height !== 'number' || !(height >= MIN_HEIGHT_M && height <= MAX_HEIGHT_M)) return null
  if (rot !== 0 && rot !== 90 && rot !== 180 && rot !== 270) return null
  const cleanTags = Array.isArray(tags) ? tags.filter((t): t is string => typeof t === 'string') : []
  return {
    name: cleanName,
    label: label.trim().slice(0, 60),
    tags: [...new Set(cleanTags.map((t) => t.trim().toLowerCase()).filter(Boolean))].slice(0, 5),
    footprint: { w, d, height: Math.round(height * 1000) / 1000 },
    x,
    z,
    rot,
    color: color.toLowerCase(),
  }
}

/**
 * Puts the piece in the scene: one object on the floor at its cell, and a catalog entry for it when
 * the catalog does not have it yet. Returns new copies; the inputs are not changed.
 */
export function placePiece(
  doc: SceneDoc,
  catalog: readonly CatalogEntry[],
  piece: MissingPiece,
): { doc: SceneDoc; catalog: CatalogEntry[]; piece: PlacedPiece } {
  const promptNorm = normalizePrompt(piece.name)
  const assetId = assetIdFor(promptNorm)
  const existing = catalog.find((e) => e.id === assetId)
  const entry: CatalogEntry = existing ?? { id: assetId, tags: [...new Set([MESHY_PACK, ...piece.tags])].sort(), footprint: piece.footprint }
  const object = { asset: assetId, x: piece.x, y: 0, z: piece.z, rot: piece.rot, scale: 1 }
  return {
    doc: { ...doc, objects: [...doc.objects, object] },
    catalog: existing ? [...catalog] : [...catalog, entry],
    piece: { ...piece, footprint: entry.footprint, assetId, promptNorm, isNew: !existing },
  }
}

/** Text sent to Meshy: the planner's description plus the style of the catalog. At most 800 characters. */
export function meshyPrompt(name: string): string {
  return `${name}. Single object, low-poly stylized game asset, flat shading, solid base, no ground, no pedestal.`.slice(0, 800)
}
