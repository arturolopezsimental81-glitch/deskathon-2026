import { computeBuildId } from '../../../scripts/build-id.mjs'
import { createApp } from './app.ts'
import { readConfig } from './config.ts'
import { supabaseStore } from './supabase-store.ts'

const repoRoot = new URL('../../../', import.meta.url)
const config = readConfig(process.env, computeBuildId(repoRoot))
// Without Supabase the API still starts and says so in /api/health (optional secrets never take it down).
const store = config.supabaseUrl && config.supabaseServiceRole ? supabaseStore(config.supabaseUrl, config.supabaseServiceRole) : null
const app = await createApp(config, store)

try {
  await app.listen({ port: config.port, host: '0.0.0.0' })
  console.log(`Zene API on port ${config.port}, build ${config.buildId}, database ${store ? 'on' : 'off'}`)
} catch (error) {
  console.error('Could not start the API', error)
  process.exit(1)
}
