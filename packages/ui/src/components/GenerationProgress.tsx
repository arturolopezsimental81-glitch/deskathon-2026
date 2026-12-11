import { Check, LoaderCircle } from 'lucide-react'
import { cn } from '../lib/cn.ts'

export const GENERATION_STEPS = ['Pedido', 'Plan', 'Modelos', 'Revisión', 'Lista'] as const

export interface GenerationLabels {
  /** The five step names, in the order of GENERATION_STEPS. */
  steps: readonly string[]
  /** "Paso 2 de 5 · Plan". */
  progress: (step: number, total: number, name: string) => string
  /** Accessible name of the stepper. */
  list: string
}

export const GENERATION_LABELS: GenerationLabels = {
  steps: GENERATION_STEPS,
  progress: (step, total, name) => `Paso ${step} de ${total} · ${name}`,
  list: 'Pasos de la generación',
}

// Level 3 component: says which step it is on, not just the percentage. 6 px bar, radius sm, primary on
// muted. With a rejection the bar turns destructive and the label says what is being fixed.
export function GenerationProgress({
  step,
  percent,
  rejection,
  labels,
  className,
}: {
  /** 1-based index into GENERATION_STEPS. */
  step: number
  percent: number
  rejection?: string
  /** Texts of the component. Spanish by default. */
  labels?: Partial<GenerationLabels>
  className?: string
}) {
  const l = { ...GENERATION_LABELS, ...labels }
  const name = l.steps[step - 1] ?? ''
  const label = rejection ?? l.progress(step, GENERATION_STEPS.length, name)
  const value = Math.max(0, Math.min(100, Math.round(percent)))
  return (
    <div className={cn('grid gap-2', className)}>
      <div className="flex items-center justify-between gap-3 text-sm">
        <span className="flex items-center gap-2 font-medium">
          <LoaderCircle className={cn('size-4 animate-spin', rejection ? 'text-destructive' : 'text-primary')} aria-hidden="true" />
          {label}
        </span>
        <span className="text-muted-foreground tabular-nums">{value} %</span>
      </div>
      <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={value} className="h-1.5 overflow-hidden rounded-sm bg-muted">
        <div className={cn('h-full transition-[width] duration-300 ease-zene', rejection ? 'bg-destructive' : 'bg-primary')} style={{ width: `${value}%` }} />
      </div>
    </div>
  )
}

/** Stepper: done is a green square with a check, current has a 2 px green border and spinner, pending is a gray number. */
export function GenerationStepper({ step, labels, className }: { step: number; labels?: Partial<GenerationLabels>; className?: string }) {
  const l = { ...GENERATION_LABELS, ...labels }
  return (
    <ol aria-label={l.list} className={cn('flex flex-wrap items-center gap-2', className)}>
      {GENERATION_STEPS.map((key, i) => {
        const name = l.steps[i] ?? key
        const n = i + 1
        const state = n < step ? 'done' : n === step ? 'current' : 'pending'
        return (
          <li key={name} aria-current={state === 'current' ? 'step' : undefined} className="flex items-center gap-2 text-sm">
            <span
              className={cn(
                'flex size-7 items-center justify-center rounded-md text-xs font-medium [&_svg]:size-4',
                state === 'done' && 'bg-primary text-primary-foreground',
                state === 'current' && 'border-2 border-primary text-primary',
                state === 'pending' && 'border border-border text-muted-foreground',
              )}
            >
              {state === 'done' ? <Check aria-hidden="true" /> : state === 'current' ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : n}
            </span>
            <span className={state === 'pending' ? 'text-muted-foreground' : 'font-medium'}>{name}</span>
            {n < GENERATION_STEPS.length ? <span aria-hidden="true" className="h-px w-6 bg-border" /> : null}
          </li>
        )
      })}
    </ol>
  )
}
