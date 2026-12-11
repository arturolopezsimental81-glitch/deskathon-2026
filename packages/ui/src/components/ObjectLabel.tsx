import { Box } from 'lucide-react'
import { cn } from '../lib/cn.ts'
import { Badge } from '../primitives/Badge.tsx'

export type ObjectState = 'validated' | 'rejected' | 'corrected'

const STATE: Record<ObjectState, { text: string; tone: 'success' | 'destructive' | 'neutral' }> = {
  validated: { text: 'Validado', tone: 'success' },
  rejected: { text: 'Rechazado', tone: 'destructive' },
  corrected: { text: 'Corregido', tone: 'neutral' },
}

// Level 3 component: names an object inside the scene and its state against the Revisor. The viewer
// anchors it to the object with a line and a dot. Name 13 Medium, size 12 with tabular numbers.
export function ObjectLabel({
  name,
  size,
  state,
  selected = false,
  className,
}: {
  name: string
  /** For example "1.6 × 0.4 × 0.4 m". */
  size: string
  state: ObjectState
  selected?: boolean
  className?: string
}) {
  const s = STATE[state]
  return (
    <div
      className={cn(
        'inline-flex items-center gap-2.5 rounded-md border bg-popover px-2.5 py-2',
        state === 'rejected' ? 'border-destructive' : selected ? 'border-2 border-primary' : 'border-input',
        className,
      )}
    >
      <Box className={cn('size-4', state === 'rejected' ? 'text-destructive' : 'text-muted-foreground')} aria-hidden="true" />
      <div className="grid">
        <span className="text-[13px] font-medium text-foreground">{name}</span>
        <span className="text-xs text-muted-foreground tabular-nums">{size}</span>
      </div>
      <Badge tone={s.tone}>{s.text}</Badge>
    </div>
  )
}
