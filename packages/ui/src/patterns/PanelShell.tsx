import type { ReactNode } from 'react'
import { cn } from '../lib/cn.ts'
import { Logo } from '../primitives/Isotype.tsx'
import { WoodBar, WoodItem } from '../components/WoodBar.tsx'

export interface PanelScene {
  id: string
  title: string
}

// Level 4 pattern: the Deska panel "Mis escenas": wood sidebar with the scene list, content on the right.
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
    <div className={cn('flex h-full overflow-hidden rounded-xl border bg-background', className)}>
      <WoodBar aria-label="Mis escenas" className="flex w-52 flex-none flex-col gap-1 p-3">
        <Logo size={24} className="mb-3 px-2 text-on-wood" />
        <p className="px-3 pb-1 text-label uppercase text-on-wood-muted">Mis escenas</p>
        {scenes.map((scene) => (
          <WoodItem
            key={scene.id}
            href={`#${scene.id}`}
            active={scene.id === activeId}
            onClick={(e) => {
              e.preventDefault()
              onSelect(scene.id)
            }}
          >
            {scene.title}
          </WoodItem>
        ))}
      </WoodBar>
      <main className="min-w-0 flex-1 overflow-y-auto p-4">{children}</main>
    </div>
  )
}
