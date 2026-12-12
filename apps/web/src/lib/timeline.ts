// Turns job_events into what the person reads (RF-UX-02, RF-AG-05, RF-FE-04, RF-UX-12).
// The worker writes five agents; the design system shows four names (René's mapping, 2026-12-11 00:40,
// confirmed by Miguel): planner -> Planificador, placer -> Buscador, validator -> Constructor,
// reviewer -> Revisor, and meshy -> Constructor if Meshy comes back. `AgentName` is the internal key
// (it picks the icon); the name on screen comes from `agentLabels(lang)`.
// A normal run, live, one row per step:
//   planner/plan -> placer/plan (step search) -> [reviewer/reject -> validator/fix]xN
//   -> reviewer/plan (step check) -> validator/plan (step build) -> reviewer/done
// Neutral steps use kind 'plan' and differ by data.step. `message` is internal (English): never shown.
// The sentence comes from agent + kind + data.step and the numbers in data, in the page's language
// (keys `timeline.*` in i18n.ts). Without data (older API) it falls back to one sentence per kind.

import type { AgentName, StepKind, TimelineStep } from '@zene/ui'
import type { SceneEvent } from './api.ts'
import { translate, type Lang, type MessageKey, type Vars } from './i18n.ts'

const AGENT_NAMES: Record<string, AgentName> = {
  planner: 'Planificador',
  placer: 'Buscador',
  validator: 'Constructor',
  reviewer: 'Revisor',
  meshy: 'Constructor',
}

export function agentName(agent: string): AgentName {
  return AGENT_NAMES[agent] ?? 'Planificador'
}

const AGENT_LABEL_KEYS: Record<AgentName, MessageKey> = {
  Planificador: 'agent.planner',
  Buscador: 'agent.finder',
  Constructor: 'agent.builder',
  Revisor: 'agent.reviewer',
}

/** The four agent names on screen, for `AgentTimeline`'s `labels.agents`. */
export function agentLabels(lang: Lang): Record<AgentName, string> {
  const out = {} as Record<AgentName, string>
  for (const [name, key] of Object.entries(AGENT_LABEL_KEYS) as [AgentName, MessageKey][]) out[name] = translate(lang, key)
  return out
}

type Data = Record<string, unknown>

const num = (d: Data, key: string): number | null => {
  const v = d[key]
  if (typeof v === 'number' && Number.isFinite(v)) return v
  if (Array.isArray(v)) return v.length
  return null
}

const ISSUE_KEYS: Record<string, MessageKey> = {
  overlap: 'issue.overlap',
  floating: 'issue.floating',
  out_of_bounds: 'issue.out_of_bounds',
  blocks_entrance: 'issue.blocks_entrance',
  unknown_asset: 'issue.unknown_asset',
}

function issueTypes(d: Data): string[] {
  const raw = Array.isArray(d['issues']) ? d['issues'] : Array.isArray(d['types']) ? d['types'] : []
  const types = raw.map((i) => (typeof i === 'string' ? i : typeof i === 'object' && i !== null ? (i as Data)['type'] : null))
  return [...new Set(types.filter((t): t is string => typeof t === 'string' && t in ISSUE_KEYS))]
}

/** "a", "a y b", "a, b y c" (or "and"). */
const joinList = (parts: string[], and: string) => (parts.length <= 1 ? (parts[0] ?? '') : `${parts.slice(0, -1).join(', ')} ${and} ${parts[parts.length - 1]}`)

const stepOf = (e: SceneEvent): string | null => {
  const s = e.data?.['step']
  return typeof s === 'string' ? s : null
}

const SCULPT_REASONS: Record<string, MessageKey> = {
  cap: 'timeline.sculpt.cap',
  failed: 'timeline.sculpt.failed',
  timeout: 'timeline.sculpt.timeout',
}

/** D-6: the Meshy step (agent meshy, data.step 'sculpt', data.status requested | ready | skipped | unavailable). */
function sculptSentence(d: Data, t: (key: MessageKey, vars?: Vars) => string): string {
  const label = typeof d['label'] === 'string' && d['label'] ? d['label'] : '—'
  if (d['status'] === 'requested') return t('timeline.sculpt.requested', { label })
  if (d['status'] === 'ready') return t('timeline.sculpt.ready', { label })
  if (d['status'] === 'unavailable') return t('timeline.sculpt.unavailable')
  const reason = typeof d['reason'] === 'string' ? SCULPT_REASONS[d['reason']] : undefined
  const base = t('timeline.sculpt.skipped', { label })
  return reason ? `${base} ${t(reason)}` : base
}

/** A Meshy piece stops being awaited after this, even if no event closed it (the worker gives up at 15 min). */
const SCULPT_WAIT_MS = 20 * 60_000

/**
 * True while a Meshy piece is on its way: requested and not closed yet, or arrived and its new version
 * not published yet. The editor keeps polling after the scene is ready, so the real piece shows up.
 */
export function sculptPending(events: readonly SceneEvent[], now: number = Date.now()): boolean {
  const index = events.findLastIndex((e) => stepOf(e) === 'sculpt')
  const last = events[index]
  if (!last) return false
  const at = new Date(last.ts).getTime()
  if (!Number.isFinite(at) || now - at >= SCULPT_WAIT_MS) return false
  const status = last.data?.['status']
  if (status === 'requested') return true
  return status === 'ready' && !events.slice(index + 1).some((e) => e.kind === 'done' || e.kind === 'error')
}

function sentence(e: SceneEvent, lang: Lang): { kind: StepKind; text: string } {
  const t = (key: MessageKey, vars?: Vars) => translate(lang, key, vars)
  const d: Data = e.data ?? {}
  const objects = num(d, 'objects')
  const missing = num(d, 'missing')
  switch (e.kind) {
    case 'plan': {
      const step = stepOf(e)
      if (step === 'search') {
        const pieces = num(d, 'assets') ?? objects
        const base = pieces === null ? t('timeline.search.none') : t('timeline.search', { count: pieces })
        return { kind: 'normal', text: missing ? `${base} ${t('timeline.search.missing', { count: missing })}` : base }
      }
      if (step === 'check') {
        const issues = num(d, 'issues') ?? 0
        const what = objects === null ? t('timeline.check.what.none') : t('timeline.check.what', { count: objects })
        const stopped = d['stopped'] === 'turns' ? ` ${t('timeline.stopped.turns')}` : d['stopped'] === 'cost' ? ` ${t('timeline.stopped.cost')}` : ''
        const text = issues === 0 ? t('timeline.check.ok', { what }) : t('timeline.check.left', { what, count: issues })
        return { kind: 'normal', text: `${text}${stopped}` }
      }
      if (step === 'sculpt') return { kind: 'normal', text: sculptSentence(d, t) }
      if (step === 'build') {
        const base = objects === null ? t('timeline.build.none') : t('timeline.build', { count: objects })
        return { kind: 'normal', text: missing ? `${base} ${t('timeline.build.missing', { count: missing })}` : base }
      }
      if (d['edit'] === true) return { kind: 'normal', text: t('timeline.edit') }
      return { kind: 'normal', text: objects === null ? t('timeline.plan.none') : t('timeline.plan', { count: objects }) }
    }
    case 'reject': {
      const n = num(d, 'issues')
      if (n === null) return { kind: 'rejected', text: t('timeline.reject.none') }
      const names = issueTypes(d).map((type) => t(ISSUE_KEYS[type] as MessageKey))
      return { kind: 'rejected', text: t('timeline.reject', { count: n, types: names.length ? ` (${joinList(names, t('timeline.and'))})` : '' }) }
    }
    case 'fix': {
      const fixed = num(d, 'fixed')
      const remaining = num(d, 'remaining') ?? 0
      if (fixed === null) return { kind: 'corrected', text: t('timeline.fix.none') }
      // A round can move pieces without lowering the count yet (trap-dense, round 1): say so plainly.
      if (fixed === 0) return { kind: 'corrected', text: remaining === 0 ? t('timeline.fix.moved') : t('timeline.fix.movedLeft', { count: remaining }) }
      const left = remaining === 0 ? '' : ` ${t('timeline.fix.left', { count: remaining })}`
      return { kind: 'corrected', text: `${t('timeline.fix', { count: fixed })}${left}` }
    }
    case 'image':
      return { kind: 'normal', text: t('timeline.image') }
    case 'done':
      return { kind: 'done', text: objects === null ? t('timeline.done.none') : t('timeline.done', { count: objects }) }
    case 'error':
      return { kind: 'rejected', text: t('timeline.error') }
    default:
      return { kind: 'normal', text: t('timeline.other') }
  }
}

/** "20:41" in the page's language, 24 h. */
export function formatTime(iso: string, lang: Lang): string {
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '' : new Intl.DateTimeFormat(lang, { hour: '2-digit', minute: '2-digit', hour12: false }).format(d)
}

export function toTimelineSteps(events: readonly SceneEvent[], lang: Lang = 'es'): TimelineStep[] {
  return events.map((e) => {
    const s = sentence(e, lang)
    return { id: String(e.id), agent: agentName(e.agent), time: formatTime(e.ts, lang), message: s.text, kind: s.kind }
  })
}

export type WorkState = 'working' | 'ready' | 'failed'

/**
 * State of the latest version from the events after `sinceId` (the last event seen when the person
 * sent a message, or -1 for a new scene).
 */
export function workState(events: readonly SceneEvent[], sinceId = -1): WorkState {
  // Meshy's notes (step 'sculpt') can come after 'done' and do not change the version on screen.
  const recent = events.filter((e) => e.id > sinceId && stepOf(e) !== 'sculpt')
  const last = recent[recent.length - 1]
  if (last?.kind === 'done') return 'ready'
  if (last?.kind === 'error') return 'failed'
  return 'working'
}

// Progress over GENERATION_STEPS: 1 Pedido, 2 Plan, 3 Modelos, 4 Revisión, 5 Lista.
function stageOf(e: SceneEvent): { step: number; percent: number } {
  if (e.kind === 'done') return { step: 5, percent: 100 }
  if (e.kind === 'reject' || e.kind === 'fix') return { step: 4, percent: 65 }
  if (e.kind === 'image') return { step: 4, percent: 85 }
  if (e.kind === 'plan') {
    const step = stepOf(e)
    if (step === 'search') return { step: 3, percent: 45 }
    if (step === 'check') return { step: 4, percent: 80 }
    if (step === 'build') return { step: 4, percent: 92 }
    if (step === 'sculpt') return { step: 3, percent: 50 }
    return { step: 2, percent: 25 }
  }
  return { step: 2, percent: 20 }
}

/** Step (1-based) and percent for GenerationProgress: the furthest stage reached since `sinceId`. */
export function progressOf(events: readonly SceneEvent[], sinceId = -1): { step: number; percent: number; rejected: boolean } {
  const recent = events.filter((e) => e.id > sinceId)
  const last = recent[recent.length - 1]
  let best = { step: 1, percent: 10 }
  for (const e of recent) {
    const s = stageOf(e)
    if (s.percent > best.percent) best = s
  }
  return { ...best, rejected: best.step < 5 && last?.kind === 'reject' }
}
