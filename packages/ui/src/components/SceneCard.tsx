import type { ReactNode } from 'react'
import { cn } from '../lib/cn.ts'
import { Button } from '../primitives/Button.tsx'
import { Tag } from '../primitives/Tag.tsx'
import { SceneFrame } from './SceneFrame.tsx'

export interface SceneCardProps {
  title: string
  /** For example: "23 objetos · aprobada". */
  meta: string
  viewer?: ReactNode
  onShare: () => void
  arHref?: string
  tag?: string
  className?: string
}

// Level 3 component: the active scene with one primary action (Compartir) and AR as a link.
export function SceneCard({ title, meta, viewer, onShare, arHref, tag, className }: SceneCardProps) {
  return (
    <article className={cn('grid gap-3 rounded-lg border bg-card p-4', className)}>
      <header>
        <h2 className="text-h2 text-foreground">{title}</h2>
        <p className="text-small text-muted-foreground">{meta}</p>
      </header>
      <SceneFrame className="aspect-video">{viewer}</SceneFrame>
      <div className="flex flex-wrap items-center gap-3">
        <Button onClick={onShare}>Compartir</Button>
        {arHref ? (
          <a href={arHref} className="text-body font-semibold text-link underline-offset-4 hover:underline">
            Ver en AR
          </a>
        ) : null}
        {tag ? <Tag className="ml-auto">{tag}</Tag> : null}
      </div>
    </article>
  )
}
