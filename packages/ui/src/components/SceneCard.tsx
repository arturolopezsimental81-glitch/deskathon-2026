import type { ReactNode } from 'react'
import { cn } from '../lib/cn.ts'
import { Button } from '../primitives/Button.tsx'
import { SceneStage } from './SceneStage.tsx'

export interface SceneCardProps {
  title: string
  /** For example "Creada hace 2 min". */
  meta: string
  count?: string
  viewer?: ReactNode
  onOpen: () => void
  selected?: boolean
  className?: string
}

// Level 3 component: a saved scene in «tus escenas». Card with 16 px padding; the 3D view brings the color.
export function SceneCard({ title, meta, count, viewer, onOpen, selected = false, className }: SceneCardProps) {
  return (
    <article className={cn('grid gap-3 rounded-lg border bg-card p-4', selected && 'border-2 border-primary p-[15px]', className)}>
      <SceneStage className="aspect-video">{viewer}</SceneStage>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-foreground">{title}</h3>
          <p className="text-sm text-muted-foreground">{meta}</p>
        </div>
        {count ? <span className="text-xs text-muted-foreground tabular-nums">{count}</span> : null}
      </div>
      <Button variant="secondary" onClick={onOpen} className="w-full">
        Abrir escena
      </Button>
    </article>
  )
}
