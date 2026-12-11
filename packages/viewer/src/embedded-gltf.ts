// glTF with embedded data, read without fetch. three's GLTFLoader reads `data:` buffers and images
// through fetch, and Deska's panel sandbox blocks every fetch, data: URIs included (seen in Deska:
// every model fell back to a box). So the viewer turns glTF JSON into a GLB in memory, and decodes
// embedded images itself with createImageBitmap.

import { ImageBitmapLoader, Loader, LoadingManager } from 'three'

const GLB_MAGIC = 0x46546c67 // 'glTF'
const CHUNK_JSON = 0x4e4f534a // 'JSON'
const CHUNK_BIN = 0x004e4942 // 'BIN\0'

interface GltfJson {
  buffers?: { uri?: string; byteLength: number }[]
  bufferViews?: { buffer: number; byteOffset?: number }[]
  [key: string]: unknown
}

const pad4 = (n: number) => (n + 3) & ~3

/** Bytes of a base64 `data:` URI. Throws on any other URI: the viewer never reaches the network. */
export function decodeDataUri(uri: string): Uint8Array<ArrayBuffer> {
  const comma = uri.indexOf(',')
  if (!uri.startsWith('data:') || comma < 0 || !uri.slice(0, comma).endsWith(';base64')) {
    throw new Error('Only base64 data: URIs are supported inside the viewer')
  }
  const bin = atob(uri.slice(comma + 1))
  const bytes = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
  return bytes
}

/**
 * glTF JSON whose buffers are base64 data: URIs → the same model as a GLB, with every buffer joined
 * into the binary chunk. Images keep their data: URIs; `dataImageManager` reads those.
 */
export function gltfJsonToGlb(text: string): ArrayBuffer {
  const json = JSON.parse(text) as GltfJson
  const buffers = json.buffers ?? []
  const parts: Uint8Array[] = []
  const offsets: number[] = []
  let size = 0
  for (const b of buffers) {
    if (b.uri === undefined) throw new Error('A glTF JSON buffer without uri cannot be embedded')
    const bytes = decodeDataUri(b.uri)
    offsets.push(size)
    parts.push(bytes)
    size = pad4(size + bytes.byteLength)
  }
  for (const view of json.bufferViews ?? []) {
    view.byteOffset = (view.byteOffset ?? 0) + (offsets[view.buffer] ?? 0)
    view.buffer = 0
  }
  if (buffers.length > 0) json.buffers = [{ byteLength: size }]

  const jsonBytes = new TextEncoder().encode(JSON.stringify(json))
  const jsonLength = pad4(jsonBytes.byteLength)
  const total = 12 + 8 + jsonLength + (buffers.length > 0 ? 8 + size : 0)
  const out = new ArrayBuffer(total)
  const view = new DataView(out)
  const bytes = new Uint8Array(out)
  view.setUint32(0, GLB_MAGIC, true)
  view.setUint32(4, 2, true)
  view.setUint32(8, total, true)
  view.setUint32(12, jsonLength, true)
  view.setUint32(16, CHUNK_JSON, true)
  bytes.set(jsonBytes, 20)
  bytes.fill(0x20, 20 + jsonBytes.byteLength, 20 + jsonLength) // JSON pads with spaces
  if (buffers.length > 0) {
    const bin = 20 + jsonLength
    view.setUint32(bin, size, true)
    view.setUint32(bin + 4, CHUNK_BIN, true)
    parts.forEach((p, i) => bytes.set(p, bin + 8 + (offsets[i] ?? 0)))
  }
  return out
}

/** Reads `data:image/...` URIs with createImageBitmap, like ImageBitmapLoader but without fetch. */
class DataImageLoader extends Loader<ImageBitmap> {
  // GLTFLoader wraps what an ImageBitmapLoader returns in a Texture; this loader returns the same thing.
  readonly isImageBitmapLoader = true

  override load(url: string, onLoad: (image: ImageBitmap) => void, _onProgress?: unknown, onError?: (err: unknown) => void): void {
    try {
      const type = url.slice(5, url.indexOf(';'))
      const blob = new Blob([decodeDataUri(url)], { type })
      createImageBitmap(blob, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }).then(onLoad, (err) => onError?.(err))
    } catch (err) {
      onError?.(err)
    }
  }

  // GLTFLoader configures its texture loader with these; nothing to set for in-memory images.
  setOptions() {
    return this
  }
}

/** A LoadingManager that sends embedded images to DataImageLoader. */
export function dataImageManager(): LoadingManager {
  const manager = new LoadingManager()
  manager.addHandler(/^data:image\//, new DataImageLoader() as unknown as ImageBitmapLoader)
  return manager
}
