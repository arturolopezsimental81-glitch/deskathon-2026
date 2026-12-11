import { useRef, type KeyboardEvent } from 'react'
import { cn } from '../lib/cn.ts'

export interface PivotTab {
  id: string
  label: string
  disabled?: boolean
}

// Level 3 component: big lowercase tabs (32 px, Medium, Bricolage). The active one is primary, the rest
// muted; no underline and no background: color is the indicator. role=tablist with left/right arrows.
export function PivotTabs({
  tabs,
  activeId,
  onChange,
  label,
  className,
}: {
  tabs: PivotTab[]
  activeId: string
  onChange: (id: string) => void
  label: string
  className?: string
}) {
  const refs = useRef<(HTMLButtonElement | null)[]>([])
  const enabled = tabs.filter((t) => !t.disabled)
  const move = (e: KeyboardEvent, current: string) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
    e.preventDefault()
    const i = enabled.findIndex((t) => t.id === current)
    const next = enabled[(i + (e.key === 'ArrowRight' ? 1 : enabled.length - 1)) % enabled.length]
    if (!next) return
    onChange(next.id)
    refs.current[tabs.indexOf(next)]?.focus()
  }
  return (
    <div role="tablist" aria-label={label} className={cn('flex gap-6 overflow-x-auto', className)}>
      {tabs.map((tab, i) => {
        const active = tab.id === activeId
        return (
          <button
            key={tab.id}
            ref={(el) => {
              refs.current[i] = el
            }}
            role="tab"
            type="button"
            aria-selected={active}
            tabIndex={active ? 0 : -1}
            disabled={tab.disabled}
            onClick={() => onChange(tab.id)}
            onKeyDown={(e) => move(e, tab.id)}
            className={cn(
              'min-h-11 font-display text-[32px] leading-none font-medium tracking-tight lowercase transition-colors duration-150 disabled:opacity-50',
              active ? 'text-primary' : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {tab.label}
          </button>
        )
      })}
    </div>
  )
}
