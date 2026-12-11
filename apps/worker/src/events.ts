// Timeline events, in the shape of the `job_events` table. The UI turns `kind` and `data` into text in
// the user's language, so `message` stays a short internal note.

export type AgentName = 'planner' | 'placer' | 'validator' | 'reviewer' | 'meshy'
export type EventKind = 'plan' | 'reject' | 'fix' | 'image' | 'done'

export interface AgentEvent {
  agent: AgentName
  kind: EventKind
  message: string
  data: Record<string, unknown>
}
