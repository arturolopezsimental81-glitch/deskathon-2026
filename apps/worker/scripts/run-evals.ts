// Agent evals (A-5, RF-AG-01, RF-02): runs the cases of evals/casos.json as real create_scene jobs
// against Supabase, the real catalog and Anthropic, then appends the result to evals/historial.json.
// Each case leaves a real scene and its timeline in job_events, so a reject and its fix can be shown.
// The jobs are inserted already 'running', so the deployed worker does not take them.
//
// Run from apps/worker (costs about 3 cents per case):
//   node --env-file=../../.env.local --experimental-strip-types scripts/run-evals.ts
//   ... scripts/run-evals.ts --only trap-dense            one case
//   ... scripts/run-evals.ts --probe "una bodega llena"   agents only, nothing stored, to try prompts
//   ... scripts/run-evals.ts --planner v2                 the planner with tools (A-3)

import Anthropic from '@anthropic-ai/sdk'
import { createClient } from '@supabase/supabase-js'
import { randomBytes } from 'node:crypto'
import { readFile, writeFile } from 'node:fs/promises'
import { anthropicClient } from '../src/model-client.ts'
import { runCreateScene } from '../src/pipeline.ts'
import { EDITOR_PROMPT_VERSION } from '../src/prompts/editor-v1.ts'
import { FIXER_PROMPT_VERSION } from '../src/prompts/fixer-v1.ts'
import { PLANNER_PROMPT_VERSION } from '../src/prompts/planner-v1.ts'
import { PLANNER_V2_PROMPT_VERSION } from '../src/prompts/planner-v2.ts'
import { runJob } from '../src/run-job.ts'
import { supabaseStore } from '../src/supabase-store.ts'

interface EvalCase {
  id: string
  kind: 'demo' | 'trap' | 'hallucination'
  prompt: string
  expect: { min_objects?: number; min_rejects?: number; no_invented_ids?: boolean }
}

interface EventRow {
  agent: string
  kind: string
  message: string
  data: Record<string, unknown>
}

const CASES_FILE = new URL('../../../evals/casos.json', import.meta.url)
const HISTORY_FILE = new URL('../../../evals/historial.json', import.meta.url)
const MAX_COST_USD = 0.25

const url = process.env.SUPABASE_URL as string
const key = process.env.SUPABASE_SERVICE_ROLE_KEY as string
const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
const store = supabaseStore(url, key)
const client = anthropicClient(new Anthropic())
const arg = (name: string) => {
  const i = process.argv.indexOf(name)
  return i >= 0 ? process.argv[i + 1] : undefined
}

const planner = arg('--planner') === 'v2' ? 'v2' : 'v1'
const probe = arg('--probe')
if (probe) {
  const catalog = await store.loadCatalog()
  const started = Date.now()
  const r = await runCreateScene({ prompt: probe, catalog, client, planner })
  for (const e of r.events) console.log(`${e.agent}:${e.kind} ${e.message} ${JSON.stringify(e.data)}`)
  console.log(`\nReply: ${r.reply}\n${r.doc.objects.length} objects, grid ${r.doc.grid.w}x${r.doc.grid.d}, issues left ${r.issues.length}`)
  const uses = new Map<string, number>()
  for (const o of r.doc.objects) uses.set(o.asset, (uses.get(o.asset) ?? 0) + 1)
  console.log(`Assets: ${[...uses].map(([id, n]) => `${id} x${n}`).join(', ')}`)
  console.log(`Cost ${r.costUsd.toFixed(4)} USD, ${((Date.now() - started) / 1000).toFixed(1)} s`)
  process.exit(0)
}

const all = (JSON.parse(await readFile(CASES_FILE, 'utf8')) as { cases: EvalCase[] }).cases
const only = arg('--only')
const cases = only ? all.filter((c) => c.id === only) : all
if (cases.length === 0) throw new Error(`No case with id ${only}`)

async function runCase(c: EvalCase) {
  const slug = `eval-${randomBytes(4).toString('hex')}`
  const scene = await db.from('scenes').insert({ slug, prompt: c.prompt }).select('id').single()
  if (scene.error) throw new Error(scene.error.message)
  const sceneId = scene.data.id as string
  const job = await db
    .from('jobs')
    .insert({ scene_id: sceneId, kind: 'create_scene', status: 'running', attempt: 1, locked_by: 'run-evals', locked_at: new Date().toISOString() })
    .select('id')
    .single()
  if (job.error) throw new Error(job.error.message)
  const jobId = job.data.id as string

  const started = Date.now()
  let error: string | null = null
  try {
    await runJob({ id: jobId, scene_id: sceneId, kind: 'create_scene', attempt: 1, payload: {} }, { store, client, planner })
    await store.finishJob(jobId)
  } catch (e) {
    error = e instanceof Error ? e.message : String(e)
    await store.failJob(jobId, error)
    await store.setSceneStatus(sceneId, 'failed')
  }
  const seconds = Number(((Date.now() - started) / 1000).toFixed(1))

  const row = (await db.from('scenes').select('status, cost_usd, doc').eq('id', sceneId).single()).data
  const events = ((await db.from('job_events').select('agent, kind, message, data').eq('scene_id', sceneId).order('id')).data ??
    []) as EventRow[]
  const calls = (await db.from('llm_calls').select('cost_usd').eq('scene_id', sceneId)).data ?? []
  const reply = (await db.from('scene_messages').select('text').eq('scene_id', sceneId).eq('role', 'agent').maybeSingle()).data?.text ?? null

  const step = (s: string) => events.find((e) => e.data.step === s)?.data
  const costUsd = Number(calls.reduce((sum, x) => sum + Number(x.cost_usd), 0).toFixed(6))
  const objects = (row?.doc as { objects?: unknown[] } | null)?.objects?.length ?? 0
  const rejects = events.filter((e) => e.kind === 'reject').length
  const fixes = events.filter((e) => e.kind === 'fix').length
  const issuesLeft = Number(step('check')?.issues ?? -1)
  const invented = (step('search')?.missing as string[] | undefined) ?? []

  const failures: string[] = []
  if (error) failures.push(`job failed: ${error}`)
  if (row?.status !== 'ready') failures.push(`scene is ${row?.status}`)
  if (costUsd > MAX_COST_USD) failures.push(`cost ${costUsd} over ${MAX_COST_USD}`)
  if (issuesLeft !== 0) failures.push(`${issuesLeft} issue(s) left`)
  if (c.expect.min_objects && objects < c.expect.min_objects) failures.push(`${objects} objects, expected ${c.expect.min_objects}`)
  if (c.expect.min_rejects && rejects < c.expect.min_rejects) failures.push(`${rejects} reject(s), expected ${c.expect.min_rejects}`)
  if (c.expect.no_invented_ids && invented.length > 0) failures.push(`invented ids: ${invented.join(', ')}`)

  return {
    id: c.id,
    kind: c.kind,
    passed: failures.length === 0,
    failures,
    cost_usd: costUsd,
    objects,
    rejects,
    fixes,
    issues_left: issuesLeft,
    invented_ids: invented,
    planner_tools: events.find((e) => e.agent === 'planner' && e.kind === 'plan')?.data.tools ?? null,
    model_calls: calls.length,
    seconds,
    reply,
    slug,
    scene_id: sceneId,
    timeline: events.map((e) => `${e.agent}:${e.kind}${e.data.step ? `/${e.data.step}` : ''}`),
  }
}

const results = []
for (const c of cases) {
  console.log(`\n${c.id}: ${c.prompt}`)
  const r = await runCase(c)
  results.push(r)
  console.log(`  ${r.passed ? 'PASS' : 'FAIL'} · ${r.objects} objects · ${r.rejects} reject(s), ${r.fixes} fix(es) · ${r.cost_usd} USD · ${r.seconds} s · slug ${r.slug}`)
  console.log(`  ${r.timeline.join(' → ')}${r.planner_tools ? ` · tools ${JSON.stringify(r.planner_tools)}` : ''}`)
  if (r.reply) console.log(`  reply: ${r.reply}`)
  for (const f of r.failures) console.log(`  - ${f}`)
}

const run = {
  date: new Date().toISOString(),
  prompts: [planner === 'v2' ? PLANNER_V2_PROMPT_VERSION : PLANNER_PROMPT_VERSION, FIXER_PROMPT_VERSION, EDITOR_PROMPT_VERSION],
  passed: results.filter((r) => r.passed).length,
  total: results.length,
  cost_usd: Number(results.reduce((s, r) => s + r.cost_usd, 0).toFixed(6)),
  results,
}
let history: unknown[] = []
try {
  history = JSON.parse(await readFile(HISTORY_FILE, 'utf8')) as unknown[]
} catch {
  // first run
}
history.push(run)
await writeFile(HISTORY_FILE, `${JSON.stringify(history, null, 2)}\n`)
console.log(`\n${run.passed} of ${run.total} passed · ${run.cost_usd} USD · saved in evals/historial.json`)
