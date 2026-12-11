import { computeBuildId } from '../../../scripts/build-id.mjs'
import { createApp } from './app.ts'
import { readConfig } from './config.ts'

const repoRoot = new URL('../../../', import.meta.url)
const config = readConfig(process.env, computeBuildId(repoRoot))
const app = await createApp(config)

try {
  await app.listen({ port: config.port, host: '0.0.0.0' })
  console.log(`Zene API on port ${config.port}, build ${config.buildId}`)
} catch (error) {
  console.error('Could not start the API', error)
  process.exit(1)
}
