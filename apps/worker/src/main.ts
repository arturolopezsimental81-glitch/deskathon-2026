// Worker entry point: reads the environment, then runs jobs one at a time until SIGTERM.
// Needs SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY and ANTHROPIC_API_KEY. Secrets are never printed.

import Anthropic from '@anthropic-ai/sdk'
import { hostname } from 'node:os'
import { workLoop } from './loop.ts'
import { anthropicClient } from './model-client.ts'
import { runJob } from './run-job.ts'
import { supabaseStore } from './supabase-store.ts'

const missing = ['SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY', 'ANTHROPIC_API_KEY'].filter((k) => !process.env[k]?.trim())
if (missing.length > 0) {
  console.error(`Missing environment variables: ${missing.join(', ')}`)
  process.exit(1)
}

const store = supabaseStore(process.env.SUPABASE_URL as string, process.env.SUPABASE_SERVICE_ROLE_KEY as string)
const client = anthropicClient(new Anthropic())
const workerId = `${hostname()}-${process.pid}`
const controller = new AbortController()

for (const signal of ['SIGTERM', 'SIGINT'] as const) {
  process.on(signal, () => {
    console.log(`${signal}: finishing the current job, then stopping`)
    controller.abort()
  })
}

console.log(`Zene worker ${workerId} waiting for jobs`)
// ZENE_PLANNER=v2 turns on the planner with tools (A-3). v1 stays the default: in the evals it keeps
// the validator's real reject that the video shows.
const planner = process.env.ZENE_PLANNER === 'v2' ? 'v2' : 'v1'
console.log(`Planner ${planner}`)
await workLoop({ store, workerId, signal: controller.signal, handle: (job) => runJob(job, { store, client, planner }) })
console.log('Zene worker stopped')
