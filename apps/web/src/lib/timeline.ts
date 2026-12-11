// Turns job_events into what the person reads (RF-UX-02, RF-FE-04).
// The worker writes five agents; the design system shows four names (decision of 2026-12-10 23:34):
// planner -> Planificador, placer -> Buscador, meshy -> Constructor, validator and reviewer -> Revisor.
// Worker messages are internal (English), so the sentence shown comes from the event kind, in Spanish.

import type { AgentName, StepKind, TimelineStep } from '@zene/ui'
import type { SceneEvent } from './api.ts'

const AGENT_NAMES: Record<string, AgentName> = {
  planner: 'Planificador',
  placer: 'Buscador',
  meshy: 'Constructor',
  validator: 'Revisor',
  reviewer: 'Revisor',
}

export function agentName(agent: string): AgentName {
  return AGENT_NAMES[agent] ?? 'Planificador'
}

const SENTENCES: Record<string, { kind: StepKind; text: string }> = {
  plan: { kind: 'normal', text: 'Planeé la escena y elegí las piezas.' },
  reject: { kind: 'rejected', text: 'Encontré un problema en el acomodo y lo mandé a corregir.' },
  fix: { kind: 'corrected', text: 'Corregí lo que marcó el Revisor.' },
  image: { kind: 'normal', text: 'Revisé cómo se ve la escena.' },
  done: { kind: 'done', text: 'Tu escena está lista.' },
  error: { kind: 'rejected', text: 'No pudimos terminar esta versión.' },
}

const timeOf = (iso: string) => {
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit', hour12: false })
}

export function toTimelineSteps(events: readonly SceneEvent[]): TimelineStep[] {
  return events.map((e) => {
    const s = SENTENCES[e.kind] ?? { kind: 'normal' as const, text: 'Trabajé en la escena.' }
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

/** Step (1-based, over Pedido, Plan, Modelos, Revisión, Lista) and percent for GenerationProgress. */
export function progressOf(events: readonly SceneEvent[], sinceId = -1): { step: number; percent: number; rejected: boolean } {
  const recent = events.filter((e) => e.id > sinceId)
  const kinds = new Set(recent.map((e) => e.kind))
  const last = recent[recent.length - 1]
  if (kinds.has('done')) return { step: 5, percent: 100, rejected: false }
  const rejected = last?.kind === 'reject'
  if (kinds.has('image')) return { step: 4, percent: 85, rejected }
  if (kinds.has('reject') || kinds.has('fix')) return { step: 4, percent: 70, rejected }
  if (kinds.has('plan')) return { step: 3, percent: 45, rejected }
  return { step: recent.length > 0 ? 2 : 1, percent: recent.length > 0 ? 25 : 10, rejected }
}
