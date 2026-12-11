import { cn } from '../lib/cn.ts'
import { Isotype } from '../primitives/Isotype.tsx'

const TAGLINE = 'Describe un lugar. Compártelo en 3D.'

// Level 4 pattern: the public page bar on wood. Expanded it shows isotype, wordmark and tagline; once the
// visitor starts exploring it collapses to the isotype. Tapping the isotype toggles it. Swipe gestures
// (only on the bar, never on the scene) are wired by the page that owns the scroll and the camera.
export function PublicTopBar({
  collapsed,
  onToggle,
  className,
}: {
  collapsed: boolean
  onToggle: () => void
  className?: string
}) {
  return (
    <header
      className={cn(
        'wood flex items-center gap-3 transition-[padding,width] duration-300 ease-zene',
        collapsed ? 'w-fit rounded-br-lg p-2' : 'w-full px-4 py-3',
        className,
      )}
    >
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={!collapsed}
        aria-controls="zene-public-bar-text"
        aria-label="Barra de Zene"
        className="inline-flex size-11 items-center justify-center rounded-md"
      >
        <Isotype size={32} />
      </button>
      {collapsed ? null : (
        <div id="zene-public-bar-text" className="min-w-0">
          <p className="text-wordmark lowercase text-on-wood">zene</p>
          <p className="truncate text-small text-on-wood-muted">{TAGLINE}</p>
        </div>
      )}
    </header>
  )
}
