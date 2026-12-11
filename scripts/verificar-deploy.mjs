// Checks that the deployed web and API serve the same build id as the local code.
// Usage: pnpm verificar-deploy -- https://zene.pluver.com https://api-zene.pluver.com

import { computeBuildId } from './build-id.mjs'

const [web = 'https://zene.pluver.com', api = 'https://api-zene.pluver.com'] = process.argv.slice(2)
const expected = computeBuildId(new URL('../', import.meta.url))
const TIMEOUT_MS = 15_000

async function fetchBuildId(url) {
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS), cache: 'no-store' })
    if (!r.ok) return { error: `HTTP ${r.status}` }
    const json = await r.json()
    return { value: json.build_id }
  } catch (e) {
    return { error: e instanceof Error ? e.message : String(e) }
  }
}

const trim = (url) => url.replace(/\/$/, '')
const checks = [
  ['web', `${trim(web)}/version.json`],
  ['api', `${trim(api)}/api/health`],
]

let allGood = true
console.log(`Expected build id: ${expected}`)
for (const [name, url] of checks) {
  const r = await fetchBuildId(url)
  const good = r.value === expected
  allGood &&= good
  const detail = r.error ? `no answer (${r.error})` : `deployed ${r.value}`
  console.log(`${good ? '✓' : '✗'} ${name}: ${detail} · ${url}`)
}
process.exit(allGood ? 0 : 1)
