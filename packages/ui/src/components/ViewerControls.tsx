import { Fullscreen, Grid3x3, Move, Orbit, RotateCcw, Sun, ZoomIn, ZoomOut, type LucideIcon } from 'lucide-react'
import { Fragment } from 'react'
import { cn } from '../lib/cn.ts'

export type ViewerAction = 'orbit' | 'pan' | 'zoomIn' | 'zoomOut' | 'floor' | 'light' | 'reset' | 'fullscreen'

interface ControlDef {
  action: ViewerAction
  label: string
  shortcut: string
  icon: LucideIcon
  /** Modes and toggles report aria-pressed; plain actions do not. */
  toggle: boolean
}

const GROUPS: ControlDef[][] = [
  [
    { action: 'orbit', label: 'Orbitar', shortcut: 'O', icon: Orbit, toggle: true },
    { action: 'pan', label: 'Mover', shortcut: 'M', icon: Move, toggle: true },
  ],
  [
    { action: 'zoomIn', label: 'Acercar', shortcut: '+', icon: ZoomIn, toggle: false },
    { action: 'zoomOut', label: 'Alejar', shortcut: '−', icon: ZoomOut, toggle: false },
  ],
  [
    { action: 'floor', label: 'Mostrar piso', shortcut: 'G', icon: Grid3x3, toggle: true },
    { action: 'light', label: 'Luz de la escena', shortcut: 'L', icon: Sun, toggle: true },
  ],
  [
    { action: 'reset', label: 'Restablecer vista', shortcut: 'R', icon: RotateCcw, toggle: false },
    { action: 'fullscreen', label: 'Pantalla completa', shortcut: 'F', icon: Fullscreen, toggle: false },
  ],
]

/** On phones floor and light are left out: six 44 px controls fit in 358 px. */
const COMPACT_HIDDEN: ViewerAction[] = ['floor', 'light']

// Level 3 component: floating camera bar, bottom center over the stage. Popover background, firm input
// border, no shadow. 44 px buttons grouped with dividers. These buttons are the accessible alternative to
// dragging. Only one camera mode is active at a time (orbit or pan); floor and light are toggles.
export interface ViewerControlsLabels {
  toolbar: string
  /** One name per action; missing ones keep the Spanish default. */
  actions: Partial<Record<ViewerAction, string>>
}

export function ViewerControls({
  active,
  onAction,
  compact = false,
  labels,
  className,
}: {
  active: Partial<Record<ViewerAction, boolean>>
  onAction: (action: ViewerAction) => void
  compact?: boolean
  /** Texts of the toolbar. Spanish by default. */
  labels?: Partial<ViewerControlsLabels>
  className?: string
}) {
  const groups = GROUPS.map((g) => g.filter((c) => !(compact && COMPACT_HIDDEN.includes(c.action))).map((c) => ({ ...c, label: labels?.actions?.[c.action] ?? c.label }))).filter(
    (g) => g.length > 0,
  )
  return (
    <div role="toolbar" aria-label={labels?.toolbar ?? 'Controles de la escena'} className={cn('inline-flex items-center rounded-lg border border-input bg-popover p-1', className)}>
      {groups.map((group, gi) => (
        <Fragment key={group[0]?.action}>
          {gi > 0 ? <span aria-hidden="true" className="mx-1 h-6 w-px bg-border" /> : null}
          {group.map(({ action, label, shortcut, icon: Icon, toggle }) => {
            const on = Boolean(active[action])
            return (
              <button
                key={action}
                type="button"
                title={`${label} · ${shortcut}`}
                aria-label={label}
                aria-keyshortcuts={shortcut === '−' ? '-' : shortcut}
                aria-pressed={toggle ? on : undefined}
                onClick={() => onAction(action)}
                className={cn(
                  'inline-flex size-11 items-center justify-center rounded-md text-foreground transition-colors duration-150 hover:bg-accent [&_svg]:size-5',
                  on && 'bg-secondary text-primary ring-1 ring-inset ring-primary',
                )}
              >
                <Icon aria-hidden="true" />
              </button>
            )
          })}
        </Fragment>
      ))}
    </div>
  )
}
