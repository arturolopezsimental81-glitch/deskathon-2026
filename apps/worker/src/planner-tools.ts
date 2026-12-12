// Planner agent with tools (A-3, RF-AG-02, RNF-AG-03): Sonnet 5.5 searches the catalog, checks its
// draft with the real validator and delivers the scene with propose_layout. The catalog summary stays
// in a cached system block, so every turn of the loop reads it from the cache. Each model call goes
// through the job's Budget (8 turns, 0.25 USD).

import type Anthropic from '@anthropic-ai/sdk'
import { LIMITS, parseSceneDoc, validateScene, type SceneDoc } from '@zene/scene-core'
import { Budget } from './budget.ts'
import { catalogSummary, footprintsOf, type CatalogEntry } from './catalog.ts'
import { toLlmCall, type LlmCall, type ModelClient, type ModelRequest } from './model-client.ts'
import { PLAN_SCHEMA } from './plan-schema.ts'
import { budgetStopMessage, PlannerError, type PlanResult } from './planner.ts'
import { PLANNER_V2_PROMPT, PLANNER_V2_PROMPT_VERSION } from './prompts/planner-v2.ts'

export const PLANNER_TOOLS_MODEL = 'claude-sonnet-5-5'
/** Model turns the planner may take, inside the job's 8. Leaves room for the fixer. */
export const PLANNER_MAX_TURNS = 5
const SEARCH_LIMIT = 12

type ToolName = 'search_catalog' | 'validate_layout' | 'propose_layout'

const { reply: _reply, ...LAYOUT_PROPERTIES } = PLAN_SCHEMA.properties
const LAYOUT_SCHEMA = {
  ...PLAN_SCHEMA,
  required: PLAN_SCHEMA.required.filter((k) => k !== 'reply'),
  properties: LAYOUT_PROPERTIES,
}

const TOOLS: Anthropic.Beta.BetaTool[] = [
  {
    name: 'search_catalog',
    description:
      'Finds catalog assets whose id or tags contain any of the words. Returns id, footprint in cells, height in meters and tags of the best matches. Words in English work best.',
    strict: true,
    input_schema: {
      type: 'object',
      additionalProperties: false,
      required: ['query'],
      properties: { query: { type: 'string', description: 'One or more words, for example "altar stone"' } },
    },
  },
  {
    name: 'validate_layout',
    description:
      'Checks a draft layout with the same validator that will check the final scene. Returns "ok" or the list of issues: overlap, floating, out_of_bounds, blocks_entrance, unknown_asset, with the indexes of the objects involved.',
    strict: true,
    input_schema: LAYOUT_SCHEMA as unknown as Anthropic.Beta.BetaTool.InputSchema,
  },
  {
    name: 'propose_layout',
    description: 'Delivers the final scene and a short reply for the user. Call it once, when the layout is ready.',
    strict: true,
    input_schema: PLAN_SCHEMA as unknown as Anthropic.Beta.BetaTool.InputSchema,
  },
]

/** Catalog entries that match any word of the query in their id or tags, best match first. */
export function searchCatalog(catalog: readonly CatalogEntry[], query: string): CatalogEntry[] {
  const words = query.toLowerCase().split(/[^a-z0-9áéíóúñ]+/).filter((w) => w.length >= 2)
  if (words.length === 0) return []
  return catalog
    .map((e) => {
      const hay = `${e.id} ${e.tags.join(' ')}`.toLowerCase()
      return { e, score: words.filter((w) => hay.includes(w)).length }
    })
    .filter((m) => m.score > 0)
    .sort((a, b) => b.score - a.score || (a.e.id < b.e.id ? -1 : 1))
    .slice(0, SEARCH_LIMIT)
    .map((m) => m.e)
}

function buildRequest(catalog: readonly CatalogEntry[], messages: Anthropic.Beta.BetaMessageParam[]): ModelRequest {
  return {
    model: PLANNER_TOOLS_MODEL,
    max_tokens: 16000,
    tools: TOOLS,
    system: [
      { type: 'text', text: PLANNER_V2_PROMPT },
      { type: 'text', text: catalogSummary(catalog), cache_control: { type: 'ephemeral' } },
    ],
    messages,
    output_config: { effort: 'medium' },
    // A policy decline on Sonnet 5.5 is retried on the fallback model inside the same call.
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
  }
}

/** Reads a layout from a tool input into a SceneDoc, or the errors to send back. */
function readLayout(input: unknown, prompt: string): { doc: SceneDoc } | { errors: string[] } {
  if (typeof input !== 'object' || input === null || Array.isArray(input)) return { errors: ['The input must be an object'] }
  const { reply: _r, ...scene } = input as Record<string, unknown>
  const parsed = parseSceneDoc({ ...scene, version: 1, prompt })
  return parsed.ok ? { doc: parsed.value } : { errors: [...parsed.errors] }
}

export async function planSceneWithTools(input: {
  prompt: string
  catalog: readonly CatalogEntry[]
  client: ModelClient
  budget?: Budget
}): Promise<PlanResult & { tools: Record<ToolName, number> }> {
  const prompt = input.prompt.trim().slice(0, LIMITS.prompt)
  const budget = input.budget ?? new Budget()
  const footprints = footprintsOf(input.catalog)
  const messages: Anthropic.Beta.BetaMessageParam[] = [{ role: 'user', content: prompt }]
  const calls: LlmCall[] = []
  const tools: Record<ToolName, number> = { search_catalog: 0, validate_layout: 0, propose_layout: 0 }
  let reminded = false

  for (let turn = 1; turn <= PLANNER_MAX_TURNS; turn++) {
    const stop = budget.stopReason()
    if (stop) throw new PlannerError(budgetStopMessage(stop), calls)
    const res = await input.client.create(buildRequest(input.catalog, messages))
    const call = toLlmCall(PLANNER_TOOLS_MODEL, PLANNER_V2_PROMPT_VERSION, res)
    calls.push(call)
    budget.record(call)

    if (res.stop_reason === 'refusal') throw new PlannerError('The model refused the request', calls)
    if (res.stop_reason === 'max_tokens') throw new PlannerError('The plan was cut off by max_tokens', calls)
    messages.push({ role: 'assistant', content: res.content })

    const uses = res.content.filter((b): b is Anthropic.Beta.BetaToolUseBlock => b.type === 'tool_use')
    if (uses.length === 0) {
      if (reminded) break
      reminded = true
      messages.push({ role: 'user', content: 'Deliver the scene now by calling propose_layout.' })
      continue
    }

    const results: Anthropic.Beta.BetaToolResultBlockParam[] = []
    let proposal: PlanResult | null = null
    for (const use of uses) {
      const name = use.name as ToolName
      if (name in tools) tools[name]++
      if (name === 'search_catalog') {
        const query = String((use.input as { query?: unknown }).query ?? '')
        const found = searchCatalog(input.catalog, query)
        const text = found.length === 0 ? 'No assets match.' : catalogSummary(found).split('\n').slice(1).join('\n')
        results.push({ type: 'tool_result', tool_use_id: use.id, content: text })
      } else if (name === 'validate_layout') {
        const layout = readLayout(use.input, prompt)
        if ('errors' in layout) {
          results.push({ type: 'tool_result', tool_use_id: use.id, is_error: true, content: layout.errors.join('\n') })
        } else {
          const issues = validateScene(layout.doc, footprints)
          const text = issues.length === 0 ? 'ok' : issues.map((i) => `${i.type} (objects ${i.objects.join(', ')}): ${i.message}`).join('\n')
          results.push({ type: 'tool_result', tool_use_id: use.id, content: text })
        }
      } else if (name === 'propose_layout') {
        const layout = readLayout(use.input, prompt)
        const reply = (use.input as { reply?: unknown }).reply
        const errors = 'errors' in layout ? layout.errors : []
        if (typeof reply !== 'string' || reply.trim() === '') errors.push('reply must be a non-empty text')
        if ('doc' in layout && errors.length === 0) {
          proposal = { doc: layout.doc, reply: reply as string, calls, piece: null }
          results.push({ type: 'tool_result', tool_use_id: use.id, content: 'Received.' })
        } else {
          results.push({ type: 'tool_result', tool_use_id: use.id, is_error: true, content: `Not valid:\n- ${errors.join('\n- ')}` })
        }
      } else {
        results.push({ type: 'tool_result', tool_use_id: use.id, is_error: true, content: `Unknown tool ${use.name}` })
      }
    }
    if (proposal) return { ...proposal, tools }
    messages.push({ role: 'user', content: results })
  }
  throw new PlannerError(`No proposal after ${calls.length} turn(s)`, calls)
}
