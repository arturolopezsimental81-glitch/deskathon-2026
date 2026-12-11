import { Check, ClipboardList, Hammer, LoaderCircle, Search, ShieldCheck, Wrench, type LucideIcon } from 'lucide-react'
import { cn } from '../lib/cn.ts'
import { Badge } from '../primitives/Badge.tsx'

export type AgentName = 'Planificador' | 'Buscador' | 'Constructor' | 'Revisor'
export type StepKind = 'normal' | 'loading' | 'rejected' | 'corrected' | 'done'

export interface TimelineStep {
  id: string
  agent: AgentName
  /** Local time, for example "20:41", or "ahora" while loading. */
  time: string
  /** First person, for example "Rechacé la estela: flota 0.4 m." */
  message: string
  kind: StepKind
}

const AGENT_ICON: Record<AgentName, LucideIcon> = {
  Planificador: ClipboardList,
  Buscador: Search,
  Constructor: Hammer,
  Revisor: ShieldCheck,
}

function StepIcon({ step }: { step: TimelineStep }) {
  const base = 'flex size-10 flex-none items-center justify-center rounded-md [&_svg]:size-5'
  if (step.kind === 'done') {
    return (
      <span className={cn(base, 'bg-primary text-primary-foreground')}>
        <Check aria-hidden="true" />
      </span>
    )
  }
  if (step.kind === 'loading') {
    return (
      <span className={cn(base, 'bg-secondary text-primary')}>
        <LoaderCircle className="animate-spin" aria-hidden="true" />
      </span>
    )
  }
  if (step.kind === 'corrected') {
    return (
      <span className={cn(base, 'bg-secondary text-primary')}>
        <Wrench aria-hidden="true" />
      </span>
    )
  }
  const Icon = AGENT_ICON[step.agent]
  return (
    <span className={cn(base, step.kind === 'rejected' ? 'bg-destructive/10 text-destructive' : 'bg-secondary text-primary')}>
      <Icon aria-hidden="true" />
    </span>
  )
}

// Level 3 component: what the agents say while they build the scene, first person and timed.
// One ordered list with aria-live="polite": screen readers announce each new step once.
// A rejection is highlighted (10 % red tint, destructive border, «Rechazo» badge) with the sentence in
// foreground, and the correction comes right after it.
export function AgentTimeline({ steps, live = true, className }: { steps: TimelineStep[]; live?: boolean; className?: string }) {
  return (
    <ol
      aria-live={live ? 'polite' : undefined}
      aria-label="Lo que hicieron los agentes"
      className={cn('grid gap-2', className)}
    >
      {steps.map((step) => (
        <li
          key={step.id}
          className={cn(
            'flex animate-enter items-start gap-3 rounded-lg p-2',
            step.kind === 'rejected' && 'border border-destructive bg-destructive/10',
          )}
        >
          <StepIcon step={step} />
          <div className="grid min-w-0 gap-0.5">
            <p className="flex flex-wrap items-center gap-2 text-xs font-medium text-muted-foreground">
              <span className="text-foreground">{step.agent}</span>
              {step.kind === 'rejected' ? <Badge tone="destructive">Rechazo</Badge> : null}
              {step.kind === 'corrected' ? <Badge tone="success">Corrección</Badge> : null}
              <span className="tabular-nums">{step.time}</span>
            </p>
            <p className={cn('text-sm', step.kind === 'loading' ? 'text-muted-foreground' : 'text-foreground', step.kind === 'done' && 'font-medium')}>
              {step.message}
            </p>
          </div>
        </li>
      ))}
    </ol>
  )
}
