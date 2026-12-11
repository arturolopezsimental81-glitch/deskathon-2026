// Turns job_events into what the person reads (RF-UX-02, RF-AG-05, RF-FE-04).
// The worker writes five agents; the design system shows four names (René's mapping, 2026-12-11 00:40,
// confirmed by Miguel): planner -> Planificador, placer -> Buscador, validator -> Constructor,
// reviewer -> Revisor, and meshy -> Constructor if Meshy comes back.
// A normal run, live, one row per step:
//   planner/plan -> placer/plan (step search) -> [reviewer/reject -> validator/fix]xN
//   -> reviewer/plan (step check) -> validator/plan (step build) -> reviewer/done
// Neutral steps use kind 'plan' and differ by data.step. `message` is internal (English): never shown.
// The sentence comes from agent + kind + data.step and the numbers in data, in Spanish. Without data
// (older API) it falls back to one sentence per kind.

import type { AgentName, StepKind, TimelineStep } from '@zene/ui'
import type { SceneEvent } from './api.ts'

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

type Data = Record<string, unknown>

const num = (d: Data, key: string): number | null => {
  const v = d[key]
  if (typeof v === 'number' && Number.isFinite(v)) return v
  if (Array.isArray(v)) return v.length
  return null
}

/** "1 objeto", "3 objetos". */
const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

const ISSUE_NAMES: Record<string, string> = {
  overlap: 'objetos encimados',
  floating: 'objetos flotando',
  out_of_bounds: 'objetos fuera del terreno',
  blocks_entrance: 'la entrada bloqueada',
  unknown_asset: 'piezas que no están en el catálogo',
}

function issueTypes(d: Data): string[] {
  const raw = Array.isArray(d['issues']) ? d['issues'] : Array.isArray(d['types']) ? d['types'] : []
  const types = raw.map((i) => (typeof i === 'string' ? i : typeof i === 'object' && i !== null ? (i as Data)['type'] : null))
  return [...new Set(types.filter((t): t is string => typeof t === 'string' && t in ISSUE_NAMES))].map((t) => ISSUE_NAMES[t] as string)
}

const joinEs = (parts: string[]) => (parts.length <= 1 ? (parts[0] ?? '') : `${parts.slice(0, -1).join(', ')} y ${parts[parts.length - 1]}`)

const stepOf = (e: SceneEvent): string | null => {
  const s = e.data?.['step']
  return typeof s === 'string' ? s : null
}

function sentence(e: SceneEvent): { kind: StepKind; text: string } {
  const d: Data = e.data ?? {}
  const objects = num(d, 'objects')
  const missing = num(d, 'missing')
  switch (e.kind) {
    case 'plan': {
      const step = stepOf(e)
      if (step === 'search') {
        const pieces = num(d, 'assets') ?? objects
        const base = pieces === null ? 'Busqué las piezas en el catálogo.' : `Busqué ${count(pieces, 'pieza', 'piezas')} en el catálogo.`
        return { kind: 'normal', text: missing ? `${base} ${count(missing, 'no está y saldrá', 'no están y saldrán')} como caja.` : base }
      }
      if (step === 'check') {
        const issues = num(d, 'issues') ?? 0
        const what = objects === null ? 'Revisé la escena' : `Revisé ${count(objects, 'objeto', 'objetos')}`
        const stopped = d['stopped'] === 'turns' ? ' Me detuve por el tope de intentos.' : d['stopped'] === 'cost' ? ' Me detuve por el tope de costo.' : ''
        return { kind: 'normal', text: issues === 0 ? `${what}, sin problemas.${stopped}` : `${what}: ${count(issues, 'problema quedó', 'problemas quedaron')} sin resolver.${stopped}` }
      }
      if (step === 'build') {
        const base = objects === null ? 'Armé la escena.' : `Armé la escena con ${count(objects, 'objeto', 'objetos')}.`
        return { kind: 'normal', text: missing ? `${base} ${count(missing, 'salió', 'salieron')} como caja.` : base }
      }
      if (d['edit'] === true) return { kind: 'normal', text: 'Preparé los cambios que pediste.' }
      return { kind: 'normal', text: objects === null ? 'Planeé la escena y elegí las piezas.' : `Planeé la escena con ${count(objects, 'objeto', 'objetos')}.` }
    }
    case 'reject': {
      const n = num(d, 'issues')
      const types = issueTypes(d)
      if (n === null) return { kind: 'rejected', text: 'Encontré un problema en el acomodo y lo mandé a corregir.' }
      return { kind: 'rejected', text: `Rechacé el acomodo: ${count(n, 'problema', 'problemas')}${types.length ? ` (${joinEs(types)})` : ''}.` }
    }
    case 'fix': {
      const fixed = num(d, 'fixed')
      const remaining = num(d, 'remaining') ?? 0
      if (fixed === null) return { kind: 'corrected', text: 'Corregí lo que marcó el Revisor.' }
      // A round can move pieces without lowering the count yet (trap-dense, round 1): say so plainly.
      if (fixed === 0) {
        const left = remaining === 0 ? '' : ` ${remaining === 1 ? 'Queda 1 problema' : `Quedan ${remaining} problemas`}.`
        return { kind: 'corrected', text: `Reacomodé las piezas.${left}` }
      }
      const left = remaining === 0 ? '' : ` ${remaining === 1 ? 'Queda 1' : `Quedan ${remaining}`}.`
      return { kind: 'corrected', text: `Corregí ${count(fixed, 'problema', 'problemas')}.${left}` }
    }
    case 'image':
      return { kind: 'normal', text: 'Revisé cómo se ve la escena.' }
    case 'done':
      return { kind: 'done', text: objects === null ? 'Tu escena está lista.' : `Tu escena está lista: ${count(objects, 'objeto', 'objetos')}.` }
    case 'error':
      return { kind: 'rejected', text: 'No pudimos terminar esta versión.' }
    default:
      return { kind: 'normal', text: 'Trabajé en la escena.' }
  }
}

const timeOf = (iso: string) => {
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit', hour12: false })
}

export function toTimelineSteps(events: readonly SceneEvent[]): TimelineStep[] {
  return events.map((e) => {
    const s = sentence(e)
    return { id: String(e.id), agent: agentName(e.agent), time: timeOf(e.ts), message: s.text, kind: s.kind }
  })
}

export type WorkState = 'working' | 'ready' | 'failed'

/**
 * State of the latest version from the events after `sinceId` (the last event seen when the person
 * sent a message, or -1 for a new scene).
 */
export function workState(events: readonly SceneEvent[], sinceId = -1): WorkState {
  const recent = events.filter((e) => e.id > sinceId)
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
