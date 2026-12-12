// Worker entry point: reads the environment, then runs jobs one at a time until SIGTERM.
// Needs SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY and ANTHROPIC_API_KEY. Secrets are never printed.

import Anthropic from '@anthropic-ai/sdk'
import { hostname } from 'node:os'
import { workLoop } from './loop.ts'
import { meshyClient } from './meshy-client.ts'
import type { MeshyDeps } from './meshy-job.ts'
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
// ZENE_PLANNER=v2 turns on the planner with tools (A-3), still experimental. v1 stays the default on
// quality and cost: in evals/historial.json it passed 5 of 5 cases for 0.10 USD, and v2 passed 4 of 5
// for 0.14 USD (one full run each).
const planner = process.env.ZENE_PLANNER === 'v2' ? 'v2' : 'v1'
console.log(`Planner ${planner}`)

// D-6: Meshy makes the one piece the catalog lacks, only with MESHY_ACTIVO=true and a key. The cap of
// credits per day comes from MESHY_TOPE_CREDITOS_DIA (30 when empty, 6 pieces).
const DEFAULT_MESHY_CREDITS_PER_DAY = 30
const meshyKey = process.env.MESHY_API_KEY?.trim()
const meshyCap = Number(process.env.MESHY_TOPE_CREDITOS_DIA) || DEFAULT_MESHY_CREDITS_PER_DAY
const meshy: MeshyDeps | undefined =
  process.env.MESHY_ACTIVO === 'true' && meshyKey ? { store, client: meshyClient(meshyKey), creditsPerDay: meshyCap } : undefined
if (process.env.MESHY_ACTIVO === 'true' && !meshyKey) console.warn('MESHY_ACTIVO=true but MESHY_API_KEY is empty: Meshy stays off')
console.log(meshy ? `Meshy on, cap ${meshyCap} credits per day` : 'Meshy off')
await workLoop({ store, workerId, signal: controller.signal, handle: (job) => runJob(job, { store, client, planner, meshy }) })
console.log('Zene worker stopped')
