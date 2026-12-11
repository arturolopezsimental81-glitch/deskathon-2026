import type { ReactNode } from 'react'
import { cn } from '../lib/cn.ts'

// Level 3 component: where the 3D scene lives. Until a viewer is passed as children, it shows the sky
// placeholder. The viewer itself belongs to packages/viewer.
export function SceneFrame({
  children,
  label = 'Vista de la escena',
  className,
}: {
  children?: ReactNode
  label?: string
  className?: string
}) {
  return (
    <figure aria-label={label} className={cn('relative m-0 overflow-hidden rounded-lg sky', className)}>
      {children}
    </figure>
  )
}
