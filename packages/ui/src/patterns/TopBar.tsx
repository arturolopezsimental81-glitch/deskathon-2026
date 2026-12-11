import { Moon, Sun } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '../lib/cn.ts'
import { Button } from '../primitives/Button.tsx'
import { Logo } from '../primitives/Isotype.tsx'

// Level 4 pattern: the top bar of the public page and the home. Logo on the left, optional actions and
// the theme toggle on the right. No surfaces of its own: it sits on the page background.
export function TopBar({
  dark,
  onToggleTheme,
  actions,
  labels,
  className,
}: {
  dark: boolean
  onToggleTheme: () => void
  /** Goes before the theme toggle, for example the ES / EN switch. */
  actions?: ReactNode
  /** Texts of the bar. Spanish by default. */
  labels?: { theme?: string }
  className?: string
}) {
  return (
    <header className={cn('flex h-16 items-center gap-3 px-4 md:px-8', className)}>
      <Logo size={28} />
      <div className="ml-auto flex items-center gap-2">
        {actions}
        <Button variant="ghost" size="icon" onClick={onToggleTheme} aria-pressed={dark} aria-label={labels?.theme ?? 'Modo oscuro'}>
          {dark ? <Moon aria-hidden="true" /> : <Sun aria-hidden="true" />}
        </Button>
      </div>
    </header>
  )
}
