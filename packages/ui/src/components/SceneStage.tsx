import type { ReactNode } from 'react'
import { cn } from '../lib/cn.ts'

// Level 3 component: the 3D viewer frame. The only place with strong color: the scene brings it. The
// frame is a neutral warm stage with soft ambient light, border and radius lg. Controls and progress
// float on top (pass them as overlay). The viewer itself (packages/viewer) goes in as children and must
// be the focusable group with aria-roledescription="visor 3D".
export function SceneStage({
  children,
  overlay,
  className,
}: {
  children?: ReactNode
  overlay?: ReactNode
  className?: string
}) {
  return (
    <div className={cn('stage relative overflow-hidden rounded-lg border', className)}>
      {children}
      {overlay ? <div className="pointer-events-none absolute inset-0 [&>*]:pointer-events-auto">{overlay}</div> : null}
    </div>
  )
}
