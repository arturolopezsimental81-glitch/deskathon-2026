// Pure parts of bundle-assets.ts, tested in bundle.test.ts.

import type { NodeIO } from '@gltf-transform/core'
import type { Footprint } from '@zene/scene-core'

export interface CatalogRow {
  id: string
  footprint_w: number
  footprint_d: number
  height_m: number | string
  glb_path: string
}

export function footprintOf(row: CatalogRow): Footprint {
  return { w: row.footprint_w, d: row.footprint_d, height: Number(row.height_m) }
}

const toDataUri = (mime: string, data: Uint8Array) => `data:${mime};base64,${Buffer.from(data).toString('base64')}`

/** A .glb as glTF JSON text whose buffers and images are data URIs: nothing to fetch. */
export async function embeddedGltf(io: NodeIO, glb: Uint8Array): Promise<string> {
  const doc = await io.readBinary(glb)
  // writeJSON names each buffer and image; with a single buffer the .glb has none to begin with.
  for (const [i, buffer] of doc.getRoot().listBuffers().entries()) buffer.setURI(`buffer${i}.bin`)
  for (const [i, texture] of doc.getRoot().listTextures().entries()) {
    texture.setURI(`image${i}.${texture.getMimeType() === 'image/jpeg' ? 'jpg' : 'png'}`)
  }
  const { json, resources } = await io.writeJSON(doc)
  for (const buffer of json.buffers ?? []) {
    if (buffer.uri && resources[buffer.uri]) buffer.uri = toDataUri('application/octet-stream', resources[buffer.uri]!)
  }
  for (const image of json.images ?? []) {
    if (image.uri && resources[image.uri]) image.uri = toDataUri(image.mimeType ?? 'image/png', resources[image.uri]!)
  }
  return JSON.stringify(json)
}
