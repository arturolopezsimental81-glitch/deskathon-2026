// Pieces of the hero viewer: the floating toolbar, the view buttons and the labels anchored to the temple.
// Built from @zene/ui primitives (Button, ObjectLabel) and tokens only.

import { Button, cn, ObjectLabel } from '@zene/ui'
import { Maximize, Orbit, RotateCcw, RotateCw, Route, Square, ZoomIn, ZoomOut, type LucideIcon } from 'lucide-react'
import { Fragment, useEffect, useState, type RefObject } from 'react'
import type { Translate } from '../../lib/i18n.ts'
import { VIEW_KEYS, type SceneTag, type ViewKey } from './scenes.ts'

export type BarAction = 'rotate' | 'auto' | 'zoomIn' | 'zoomOut' | 'reset' | 'fullscreen'

interface BarButton {
  action: BarAction
  icon: LucideIcon
  shortcut?: string
}

const GROUPS: BarButton[][] = [
  [
    { action: 'rotate', icon: RotateCw, shortcut: 'R' },
    { action: 'auto', icon: Orbit },
  ],
  [
    { action: 'zoomIn', icon: ZoomIn, shortcut: '+' },
    { action: 'zoomOut', icon: ZoomOut, shortcut: '-' },
  ],
  [
    { action: 'reset', icon: RotateCcw, shortcut: '0' },
    { action: 'fullscreen', icon: Maximize, shortcut: 'F' },
  ],
]

const BAR_LABEL: Record<BarAction, Parameters<Translate>[0]> = {
  rotate: 'landing.bar.rotate',
  auto: 'landing.bar.auto',
  zoomIn: 'landing.bar.zoomIn',
  zoomOut: 'landing.bar.zoomOut',
  reset: 'landing.bar.reset',
  fullscreen: 'landing.bar.fullscreen',
}

/** Floating camera bar, 44 px buttons. «Giro automático» is a toggle; the rest are plain actions. */
export function ViewerBar({
  t,
  auto,
  canFullscreen,
  controls,
  onAction,
  className,
}: {
  t: Translate
  auto: boolean
  canFullscreen: boolean
  controls: string
  onAction: (a: BarAction) => void
  className?: string
}) {
  return (
    <div
      role="toolbar"
      aria-label={t('landing.bar.label')}
      aria-controls={controls}
      className={cn('absolute bottom-2 left-1/2 z-10 inline-flex -translate-x-1/2 items-center rounded-lg border border-input bg-popover p-1', className)}
    >
      {GROUPS.map((group, gi) => (
        <Fragment key={group[0]?.action}>
          {gi > 0 ? <span aria-hidden="true" className="mx-1 h-6 w-px bg-border" /> : null}
          {group
            .filter((b) => b.action !== 'fullscreen' || canFullscreen)
            .map(({ action, icon: Icon, shortcut }) => (
              <Button
                key={action}
                variant="ghost"
                size="icon"
                title={shortcut ? `${t(BAR_LABEL[action])} · ${shortcut}` : t(BAR_LABEL[action])}
                aria-label={t(BAR_LABEL[action])}
                aria-keyshortcuts={shortcut}
                aria-pressed={action === 'auto' ? auto : undefined}
                onClick={() => onAction(action)}
                className="[&_svg]:size-5 aria-pressed:bg-secondary aria-pressed:text-primary aria-pressed:ring-1 aria-pressed:ring-primary aria-pressed:ring-inset"
              >
                <Icon aria-hidden="true" />
              </Button>
            ))}
        </Fragment>
      ))}
    </div>
  )
}

/** Overview, ground level and from above (ghost toggles), and «Recorrido» / «Detener» (secondary). */
export function ViewButtons({
  t,
  pressed,
  touring,
  controls,
  onView,
  onTour,
}: {
  t: Translate
  pressed: ViewKey | null
  touring: boolean
  controls: string
  onView: (v: ViewKey) => void
  onTour: () => void
}) {
  return (
    <div role="group" aria-label={t('landing.views.label')} className="flex flex-wrap justify-center gap-2">
      {VIEW_KEYS.map((v) => (
        <Button
          key={v}
          variant="ghost"
          aria-pressed={pressed === v}
          aria-controls={controls}
          onClick={() => onView(v)}
          className="border border-transparent aria-pressed:border-primary aria-pressed:bg-secondary"
        >
          {t(`landing.view.${v}`)}
        </Button>
      ))}
      <Button variant="secondary" aria-controls={controls} onClick={onTour}>
        {touring ? <Square aria-hidden="true" /> : <Route aria-hidden="true" />}
        {touring ? t('landing.tour.stop') : t('landing.tour.start')}
      </Button>
    </div>
  )
}

/**
 * A label anchored to a point of the model (a model-viewer hotspot). model-viewer sets `data-visible`
 * while the point faces the camera, so labels behind the temple fade out. On phones only the name.
 */
export function TagHotspot({ tag, t }: { tag: SceneTag; t: Translate }) {
  return (
    <div
      slot={`hotspot-${tag.id}`}
      data-position={tag.position.join(' ')}
      data-normal={tag.normal.join(' ')}
      data-visibility-attribute="visible"
      className="pointer-events-none relative size-2.5 transition-opacity duration-(--duration-out) ease-zene [&:not([data-visible])]:opacity-0"
    >
      <span aria-hidden="true" className="absolute inset-0 rounded-full border-2 border-foreground bg-popover" />
      <span aria-hidden="true" className="absolute bottom-full left-1/2 w-px bg-foreground" style={{ height: tag.line }} />
      <div className={cn('absolute', tag.side === 'right' ? 'left-1/2' : 'right-1/2')} style={{ bottom: `calc(100% + ${tag.line}px)` }}>
        <ObjectLabel
          name={t(`landing.tag.${tag.id}`)}
          size={tag.size}
          state={tag.corrected ? 'corrected' : undefined}
          stateLabel={t('landing.tag.corrected')}
          className="whitespace-nowrap max-sm:[&_.tabular-nums]:hidden [&>svg]:hidden"
        />
      </div>
    </div>
  )
}

/** The loading card over the viewer: label, percent and a bar that grows with transform only. */
export function LoadingCard({ label, value }: { label: string; value: number }) {
  const pct = Math.round(value * 100)
  return (
    <div className="absolute bottom-18 left-1/2 z-10 grid w-[min(280px,calc(100%-32px))] -translate-x-1/2 gap-2 rounded-lg border border-input bg-popover p-3">
      <p className="flex justify-between text-sm">
        <strong className="font-medium">{label}</strong>
        <span className="text-muted-foreground tabular-nums">{pct} %</span>
      </p>
      <div aria-hidden="true" className="h-1.5 overflow-hidden rounded-sm bg-secondary">
        <div className="h-full origin-left bg-primary" style={{ transform: `scaleX(${value})` }} />
      </div>
    </div>
  )
}

/** True while `ref` has the focus and was reached with the keyboard (model-viewer's inner focus has no tokens). */
export function useKeyboardFocus(ref: RefObject<HTMLElement | null>, ready: boolean): boolean {
  const [focus, setFocus] = useState(false)
  useEffect(() => {
    let kbd = false
    const el = ref.current
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Tab') kbd = true
    }
    const onPointer = () => {
      kbd = false
    }
    const onFocus = () => setFocus(kbd)
    const onBlur = () => setFocus(false)
    document.addEventListener('keydown', onKey, true)
    document.addEventListener('pointerdown', onPointer, true)
    el?.addEventListener('focusin', onFocus)
    el?.addEventListener('focusout', onBlur)
    return () => {
      document.removeEventListener('keydown', onKey, true)
      document.removeEventListener('pointerdown', onPointer, true)
      el?.removeEventListener('focusin', onFocus)
      el?.removeEventListener('focusout', onBlur)
    }
  }, [ref, ready])
  return focus
}
