// RF-WRK-02 and RF-UX-10: the editor sends the viewer's capture (`SceneView.screenshot()`, a data URL)
// so the public view and the Deska panel have a still image. Only real PNG, JPEG or WebP pass.

/** A 1920x1080 PNG of a low-poly scene stays well under this. */
export const MAX_SCREENSHOT_BYTES = 3 * 1024 * 1024
/** Base64 grows 4/3, plus the data URL prefix and the JSON around it. */
export const SCREENSHOT_BODY_LIMIT = Math.ceil((MAX_SCREENSHOT_BYTES * 4) / 3) + 4096

export interface Screenshot {
  bytes: Uint8Array
  contentType: 'image/png' | 'image/jpeg' | 'image/webp'
  ext: 'png' | 'jpg' | 'webp'
}

const DATA_URL = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/]+={0,2})$/

const startsWith = (bytes: Uint8Array, sig: readonly number[], at = 0) => sig.every((b, i) => bytes[at + i] === b)

/** What the first bytes say the file is, whatever the data URL claims. */
function sniff(bytes: Uint8Array): Screenshot['contentType'] | null {
  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 'image/png'
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) return 'image/jpeg'
  if (startsWith(bytes, [0x52, 0x49, 0x46, 0x46]) && startsWith(bytes, [0x57, 0x45, 0x42, 0x50], 8)) return 'image/webp'
  return null
}

const EXT: Record<Screenshot['contentType'], Screenshot['ext']> = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' }

/** Decodes the data URL. Null when it is not an image of an allowed type or is too big. */
export function parseScreenshot(dataUrl: string): Screenshot | null {
  const m = DATA_URL.exec(dataUrl)
  if (!m) return null
  const bytes = new Uint8Array(Buffer.from(m[2]!, 'base64'))
  if (bytes.byteLength === 0 || bytes.byteLength > MAX_SCREENSHOT_BYTES) return null
  const real = sniff(bytes)
  if (!real || real !== m[1]) return null
  return { bytes, contentType: real, ext: EXT[real] }
}
