// Build id: a hash of the source files under apps/ and packages/.
// Every build computes it, the web serves it at /version.json and the API returns it at /api/health.
// Usage: node scripts/build-id.mjs   (prints the build id that should be deployed)

import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const SOURCE_DIRS = ['apps', 'packages']
const IGNORED = new Set(['node_modules', 'dist', '.tmp', 'coverage', '.turbo'])
const ID_LENGTH = 8

function listFiles(dir) {
  const out = []
  for (const name of readdirSync(dir)) {
    if (IGNORED.has(name)) continue
    const path = join(dir, name)
    if (statSync(path).isDirectory()) out.push(...listFiles(path))
    else out.push(path)
  }
  return out
}

/** @param {string | URL} root repo root */
export function computeBuildId(root) {
  const base = root instanceof URL ? fileURLToPath(root) : root
  const hash = createHash('sha256')
  const files = SOURCE_DIRS.flatMap((dir) => {
    try {
      return listFiles(join(base, dir))
    } catch {
      return []
    }
  })
    .map((path) => ({ path, rel: relative(base, path).split(sep).join('/') }))
    .sort((a, b) => (a.rel < b.rel ? -1 : 1))
  for (const { path, rel } of files) {
    // Normalized line endings: the id is the same on Windows and inside the container.
    const content = readFileSync(path).toString('latin1').replace(/\r\n/g, '\n')
    hash.update(rel).update('\0').update(content, 'latin1').update('\0')
  }
  return hash.digest('hex').slice(0, ID_LENGTH)
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  console.log(computeBuildId(new URL('../', import.meta.url)))
}
