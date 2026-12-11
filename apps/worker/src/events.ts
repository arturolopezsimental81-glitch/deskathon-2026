// Timeline events, in the shape of the `job_events` table. The UI turns `agent`, `kind` and `data` into
// text in the user's language, so `message` stays a short internal note.
//
// Who does what (decision of 2026-12-11, names on screen in brackets):
// - planner [Planificador]: plans the scene or the edit (kind 'plan').
// - placer [Buscador]: matches each object with the catalog (kind 'plan', data.step 'search').
// - reviewer [Revisor]: checks the scene with validateScene. Rejects it ('reject') or approves it
//   (kind 'plan', data.step 'check'), and says when the version is ready ('done').
// - validator [Constructor]: fixes what the Revisor rejected ('fix') and builds the three .glb files
//   (kind 'plan', data.step 'build').
// - meshy [Constructor]: generates a missing model (not used in the MVP).
// The table only allows the kinds below, so the neutral steps use kind 'plan' with `data.step`.

export type AgentName = 'planner' | 'placer' | 'validator' | 'reviewer' | 'meshy'
export type EventKind = 'plan' | 'reject' | 'fix' | 'image' | 'done'
export type EventStep = 'search' | 'check' | 'build'

export interface AgentEvent {
  agent: AgentName
  kind: EventKind
  message: string
  data: Record<string, unknown>
}

/** Writes one event to the timeline as soon as it happens (RF-AG-05). */
export type Emit = (event: AgentEvent) => Promise<void>

export const noEmit: Emit = async () => {}
