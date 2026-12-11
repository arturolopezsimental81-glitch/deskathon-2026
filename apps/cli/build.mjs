// Builds the publishable `zene` package in place. The Deska panel is not in it: it goes to Deska's
// Marketplace (ADR-0006).
//   dist/zene.mjs   the CLI, one file with no dependencies (Node 22 has fetch)
//   skill/SKILL.md  the agent skill (skill/SKILL.md at the repo root), for `zene skill`
import { chmod, cp, readFile, rm } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'

const here = path.dirname(fileURLToPath(import.meta.url))
const repo = path.resolve(here, '../..')
const { version } = JSON.parse(await readFile(path.join(here, 'package.json'), 'utf8'))

await rm(path.join(here, 'dist'), { recursive: true, force: true })
await build({
  entryPoints: [path.join(here, 'src/main.ts')],
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node22',
  outfile: path.join(here, 'dist/zene.mjs'),
  banner: { js: '#!/usr/bin/env node' },
  define: { ZENE_VERSION: JSON.stringify(version) },
})
await chmod(path.join(here, 'dist/zene.mjs'), 0o755)

await rm(path.join(here, 'skill'), { recursive: true, force: true })
await cp(path.join(repo, 'skill/SKILL.md'), path.join(here, 'skill/SKILL.md'))

console.log(`zene ${version}: dist/zene.mjs y skill/SKILL.md listos`)
