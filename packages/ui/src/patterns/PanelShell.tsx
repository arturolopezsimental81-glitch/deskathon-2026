import type { ReactNode } from 'react'
import { cn } from '../lib/cn.ts'
import { Logo } from '../primitives/Isotype.tsx'

export interface PanelScene {
  id: string
  title: string
  meta: string
}

// Level 4 pattern: the Deska panel «Mis escenas». A card sidebar with the scene list (the active one on
// secondary with a primary marker) and the content on the right. Surfaces and borders, no shadows.
export function PanelShell({
  scenes,
  activeId,
  onSelect,
  children,
  className,
}: {
  scenes: PanelScene[]
  activeId?: string
  onSelect: (id: string) => void
  children: ReactNode
  className?: string
}) {
  return (
    <div className={cn('flex h-full overflow-hidden rounded-lg border bg-background', className)}>
      <nav aria-label="Mis escenas" className="flex w-56 flex-none flex-col gap-1 border-r bg-card p-3">
        <Logo size={24} className="mb-4 px-2" />
        <p className="px-2 pb-1 text-xs font-medium text-muted-foreground">Mis escenas</p>
        {scenes.map((scene) => {
          const active = scene.id === activeId
          return (
            <a
              key={scene.id}
              href={`#${scene.id}`}
              aria-current={active ? 'page' : undefined}
              onClick={(e) => {
                e.preventDefault()
                onSelect(scene.id)
              }}
              className={cn(
                'grid min-h-11 rounded-md px-2 py-1.5 transition-colors duration-150',
                active ? 'bg-secondary shadow-[inset_2px_0_0_var(--primary)]' : 'hover:bg-accent',
              )}
            >
              <span className="text-sm font-medium text-foreground">{scene.title}</span>
              <span className="text-xs text-muted-foreground">{scene.meta}</span>
            </a>
          )
        })}
      </nav>
      <main className="min-w-0 flex-1 overflow-y-auto p-4">{children}</main>
    </div>
  )
}
