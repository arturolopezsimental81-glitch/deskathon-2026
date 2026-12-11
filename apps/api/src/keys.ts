// Slugs and edit keys. Only the SHA-256 hash of an edit key is stored (ADR-0003).
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'

const SLUG_ALPHABET = 'abcdefghijkmnpqrstuvwxyz23456789' // no 0/o/1/l: easy to read aloud and type
const SLUG_LENGTH = 8
const KEY_BYTES = 24

/** Short public link id, hard to guess (32^8 ≈ 10^12). */
export function newSlug(): string {
  const bytes = randomBytes(SLUG_LENGTH)
  let slug = ''
  for (const b of bytes) slug += SLUG_ALPHABET[b % SLUG_ALPHABET.length]
  return slug
}

/** Secret edit key, returned once to whoever creates the scene. */
export function newEditKey(): string {
  return randomBytes(KEY_BYTES).toString('base64url')
}

export function hashKey(key: string): string {
  return createHash('sha256').update(key, 'utf8').digest('hex')
}

/** Compares a candidate key with a stored hash in constant time. */
export function keyMatches(candidate: string, storedHash: string): boolean {
  const a = Buffer.from(hashKey(candidate), 'hex')
  const b = Buffer.from(storedHash, 'hex')
  return a.length === b.length && timingSafeEqual(a, b)
}
