import type { HTMLAttributes } from 'react'
import { cn } from '../lib/cn.ts'

// Level 3 component: a bar on wood (panel sidebar, public top bar). Text on it uses on-wood; never put
// paragraphs or the primary action on wood. The active item is a surface plate with ink text.
export function WoodBar({ className, ...props }: HTMLAttributes<HTMLElement>) {
  return <nav className={cn('wood', className)} {...props} />
}

export function WoodItem({ active = false, className, ...props }: HTMLAttributes<HTMLAnchorElement> & { active?: boolean; href?: string }) {
  return (
    <a
      aria-current={active ? 'page' : undefined}
      className={cn(
        'flex min-h-11 items-center rounded-md px-3 text-body',
        active ? 'bg-card font-semibold text-foreground' : 'text-on-wood hover:bg-white/10',
        className,
      )}
      {...props}
    />
  )
}
