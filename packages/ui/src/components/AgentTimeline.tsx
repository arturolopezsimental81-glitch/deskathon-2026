import { cn } from '../lib/cn.ts'
import { StateIcon, type StepState } from '../primitives/StateIcon.tsx'

export type AgentName = 'Planificador' | 'Buscador' | 'Constructor' | 'Revisor'

export interface TimelineStep {
  id: string
  agent: AgentName
  message: string
  state: StepState
}

const MESSAGE_COLOR: Record<StepState, string> = {
  neutral: 'text-muted-foreground',
  rejected: 'text-warning',
  approved: 'text-success',
}

// Level 3 component: the four agents at work. The list is announced politely to screen readers
// without stealing focus, and each new step enters with a short fade (none with reduced motion).
export function AgentTimeline({ steps, className }: { steps: TimelineStep[]; className?: string }) {
  return (
    <ol aria-live="polite" aria-label="Lo que hicieron los agentes" className={cn('grid gap-1', className)}>
      {steps.map((step) => (
        <li key={step.id} className="flex animate-enter items-start gap-3 py-2">
          <StateIcon state={step.state} />
          <div className="min-w-0">
            <p className="text-body font-semibold text-foreground">{step.agent}</p>
            <p className={cn('text-small', MESSAGE_COLOR[step.state])}>{step.message}</p>
          </div>
        </li>
      ))}
    </ol>
  )
}
