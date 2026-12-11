import { cn } from '../lib/cn.ts'

export type StepState = 'neutral' | 'rejected' | 'approved'

const GLYPH: Record<StepState, string> = { neutral: '·', rejected: '!', approved: '✓' }
const LABEL: Record<StepState, string> = { neutral: 'Paso', rejected: 'Rechazado', approved: 'Aprobado' }
const COLOR: Record<StepState, string> = {
  neutral: 'text-state-neutral',
  rejected: 'text-warning',
  approved: 'text-success',
}

// Level 2 primitive: the state never depends on color alone, it always carries its glyph and label.
export function StateIcon({ state, className }: { state: StepState; className?: string }) {
  return (
    <span
      role="img"
      aria-label={LABEL[state]}
      className={cn(
        'inline-flex size-5.5 flex-none items-center justify-center rounded-full border-2 border-current text-[12px] font-bold leading-none',
        COLOR[state],
        className,
      )}
    >
      {GLYPH[state]}
    </span>
  )
}
