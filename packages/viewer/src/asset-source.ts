// How the viewer gets models (RF-VIS-04). It never builds a URL: the host decides where
// bytes come from (Supabase Storage on the web, the bundled package inside Deska).

import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import type { Group } from 'three'
import { dataImageManager, gltfJsonToGlb } from './embedded-gltf.ts'

/** A binary .glb, or glTF JSON text with embedded buffers (what the Deska package ships). */
export type ModelData = ArrayBuffer | string

export interface ViewerAssetSource {
  /** Returns the model for a catalog id, or null when the host does not have it. */
  get(assetId: string): Promise<ModelData | null>
}

// No Draco, meshopt or KTX2 loaders are set up (RNF-VIS-03): the Deska sandbox forbids WASM.
// Embedded images go through dataImageManager, never fetch (the Deska sandbox blocks it).
const loader = new GLTFLoader(dataImageManager())

/**
 * Parses a model from memory, without any fetch: glTF JSON becomes a GLB first. Rejects with the
 * loader's message on bad data.
 */
export function parseModel(data: ModelData): Promise<Group> {
  return new Promise((resolve, reject) => {
    const fail = (err: unknown) => reject(err instanceof Error ? err : new Error(String(err)))
    let bytes: ArrayBuffer
    try {
      bytes = typeof data === 'string' ? gltfJsonToGlb(data) : data
    } catch (err) {
      fail(err)
      return
    }
    loader.parse(bytes, '', (gltf) => resolve(gltf.scene), fail)
  })
}

/** Loads every distinct asset once. Assets the host lacks or that fail to parse are left out. */
export async function loadModels(
  source: ViewerAssetSource,
  assetIds: Iterable<string>,
): Promise<{ models: Map<string, Group>; missing: string[] }> {
  const models = new Map<string, Group>()
  const missing: string[] = []
  for (const id of new Set(assetIds)) {
    try {
      const data = await source.get(id)
      if (data === null) {
        missing.push(id)
        continue
      }
      models.set(id, await parseModel(data))
    } catch {
      missing.push(id)
    }
  }
  return { models, missing }
}
