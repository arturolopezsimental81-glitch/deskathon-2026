// The hero's 3D viewer: a real zene scene in <model-viewer>, loaded from its public URL. Views, a 4-stop
// tour of the temple, labels on the temple, a slow auto-rotate that pauses (button, out of view, hidden
// tab, reduced motion) and touch-action pan-y so the page still scrolls on a phone. Until model-viewer
// loads, and if it never does or there is no WebGL, the scene's poster shows with its alt text.

import { cn, Notice } from '@zene/ui'
import { useCallback, useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react'
import type { Translate } from '../../lib/i18n.ts'
import { hasWebGl, isModelViewerReady, loadModelViewer } from '../../lib/model-viewer.ts'
import { useReducedMotion } from './motion.tsx'
import { formatOrbit, formatTarget, HERO_FOV, nearestTheta, nextTourIndex, orbitLimits, SCENES, type CameraPoint, type SceneKey, type ViewKey } from './scenes.ts'
import { TagHotspot, ViewButtons, ViewerBar, type BarAction } from './ViewerParts.tsx'

export const HERO_VIEWER_ID = 'landing-viewer'
const DECAY = 110
const TOUR_DECAY = 260
const TOUR_DWELL_MS = 3400
const HOLD_MS = 1200
const FADE_OUT_MS = 150
const ZOOM_STEPS = 3

const frames = (n: number) =>
  new Promise<void>((resolve) => {
    const step = (k: number) => (k <= 0 ? resolve() : requestAnimationFrame(() => step(k - 1)))
    step(n)
  })

export interface HeroViewerProps {
  t: Translate
  scene: SceneKey
  onSceneChange: (key: SceneKey) => void
  announce: (message: string) => void
}

export function HeroViewer({ t, scene, onSceneChange, announce }: HeroViewerProps) {
  const reduce = useReducedMotion()
  const box = useRef<HTMLDivElement | null>(null)
  const mvRef = useRef<HTMLElement | null>(null)
  const [webgl] = useState(hasWebGl)
  const [defined, setDefined] = useState(false)
  const [shown, setShown] = useState<SceneKey>(scene)
  const [swapping, setSwapping] = useState(false)
  const [progress, setProgress] = useState<number | null>(null)
  const [failed, setFailed] = useState(false)
  const [auto, setAuto] = useState(true)
  const [holding, setHolding] = useState(false)
  const [inView, setInView] = useState(true)
  const [pageHidden, setPageHidden] = useState(false)
  const [pressed, setPressed] = useState<ViewKey | null>('general')
  const [tourIndex, setTourIndex] = useState<number | null>(null)
  const [kbdFocus, setKbdFocus] = useState(false)
  const holdTimer = useRef(0)
  const tourTimer = useRef(0)
  const pendingTour = useRef(false)
  const announceReady = useRef(false)
  const touring = tourIndex !== null
  const sc = SCENES[shown]
  const name = t(`landing.scene.${shown}.name`)
  const alt = t(`landing.scene.${shown}.alt`)
  const limits = orbitLimits(sc.limits)
  const canFullscreen = typeof document !== 'undefined' && document.fullscreenEnabled === true
  const autoOn = auto && !reduce && !touring && !holding && inView && !pageHidden

  useEffect(() => {
    if (!webgl) return
    let alive = true
    void loadModelViewer().then((ok) => {
      if (alive && ok) void customElements.whenDefined('model-viewer').then(() => alive && setDefined(true))
    })
    return () => {
      alive = false
    }
  }, [webgl])

  const hold = useCallback(() => {
    setHolding(true)
    window.clearTimeout(holdTimer.current)
    holdTimer.current = window.setTimeout(() => setHolding(false), HOLD_MS)
  }, [])

  // The auto-rotate turns the model, not the camera: hand that turn to the camera first so every view
  // lands on the same spot of the temple, without a jump.
  const goTo = useCallback(
    async (point: CameraPoint, decay: number) => {
      hold()
      const mv = mvRef.current
      if (!isModelViewerReady(mv)) return
      const y = mv.turntableRotation
      if (y) {
        const o = mv.getCameraOrbit()
        mv.resetTurntableRotation(0)
        mv.setAttribute('camera-orbit', `${o.theta - y}rad ${o.phi}rad ${o.radius}m`)
        mv.jumpCameraToGoal()
        await frames(2)
      }
      const current = (mv.getCameraOrbit().theta * 180) / Math.PI
      mv.setAttribute('interpolation-decay', String(decay))
      mv.setAttribute('camera-target', formatTarget(point.target))
      mv.setAttribute('camera-orbit', formatOrbit([nearestTheta(point.orbit[0], current), point.orbit[1], point.orbit[2]]))
      if (reduce) mv.jumpCameraToGoal()
    },
    [hold, reduce],
  )

  const tourRef = useRef<number | null>(null)
  tourRef.current = tourIndex
  const stopTour = useCallback(
    (byUser: boolean) => {
      window.clearTimeout(tourTimer.current)
      pendingTour.current = false
      if (tourRef.current !== null && byUser) announce(t('landing.tour.stopped'))
      tourRef.current = null
      setTourIndex(null)
    },
    [announce, t],
  )

  const setView = useCallback(
    (key: ViewKey, quiet = false) => {
      stopTour(false)
      void goTo(SCENES[shown].views[key], DECAY)
      setPressed(key)
      if (!quiet) announce(`${t(`landing.view.${key}`)}.`)
    },
    [announce, goTo, shown, stopTour, t],
  )

  // Tour: one stop every 3.4 s, announced, then back to the overview.
  useEffect(() => {
    if (tourIndex === null) return
    const stops = SCENES.templo.tour
    const stop = stops[tourIndex]
    if (!stop) return
    const stopName = t(`landing.tour.${stop.id}.name`)
    void goTo(stop, TOUR_DECAY)
    setPressed(null)
    announce(t('landing.tour.say', { n: tourIndex + 1, total: stops.length, name: stopName, text: t(`landing.tour.${stop.id}.text`) }))
    tourTimer.current = window.setTimeout(() => {
      const next = nextTourIndex(tourIndex, stops.length)
      setTourIndex(next)
      if (next === null) {
        setView('general', true)
        announce(t('landing.tour.done'))
      }
    }, TOUR_DWELL_MS)
    return () => window.clearTimeout(tourTimer.current)
    // Runs once per stop; texts follow the language of the moment the stop starts.
  }, [tourIndex])

  const toggleTour = () => {
    if (touring || pendingTour.current) return stopTour(true)
    if (shown !== 'templo' || scene !== 'templo') {
      pendingTour.current = true
      onSceneChange('templo')
      return
    }
    setTourIndex(0)
  }

  // A new scene from «Ver en 3D»: short fade out, new src, overview of that scene, fade in on load.
  useEffect(() => {
    if (scene === shown) return
    if (!pendingTour.current) stopTour(false)
    setFailed(false)
    announceReady.current = true
    announce(t('landing.viewer.say.loading', { name: t(`landing.scene.${scene}.name`) }))
    if (reduce) {
      setShown(scene)
      return
    }
    setSwapping(true)
    const timer = window.setTimeout(() => setShown(scene), FADE_OUT_MS)
    return () => window.clearTimeout(timer)
  }, [scene])

  useEffect(() => {
    const mv = mvRef.current
    if (!mv || !defined) return
    const onLoad = () => {
      setProgress(null)
      setSwapping(false)
      if (isModelViewerReady(mv)) {
        mv.resetTurntableRotation(0)
        mv.jumpCameraToGoal()
      }
      setPressed('general')
      if (announceReady.current) {
        announceReady.current = false
        announce(t('landing.viewer.say.ready', { name: t(`landing.scene.${shown}.name`) }))
      }
      if (pendingTour.current && shown === 'templo') {
        pendingTour.current = false
        setTourIndex(0)
      }
    }
    const onError = () => {
      setProgress(null)
      setSwapping(false)
      setFailed(true)
      pendingTour.current = false
      announce(t('landing.viewer.say.error'))
    }
    const onProgress = (e: Event) => {
      const p = (e as CustomEvent<{ totalProgress?: number }>).detail?.totalProgress
      if (typeof p === 'number') setProgress(p >= 1 ? null : p)
    }
    const onCamera = (e: Event) => {
      if ((e as CustomEvent<{ source?: string }>).detail?.source === 'user-interaction') {
        setPressed(null)
        stopTour(true)
      }
    }
    mv.addEventListener('load', onLoad)
    mv.addEventListener('error', onError)
    mv.addEventListener('progress', onProgress)
    mv.addEventListener('camera-change', onCamera)
    return () => {
      mv.removeEventListener('load', onLoad)
      mv.removeEventListener('error', onError)
      mv.removeEventListener('progress', onProgress)
      mv.removeEventListener('camera-change', onCamera)
    }
  }, [announce, defined, shown, stopTour, t])

  // Pause out of view (and stop the tour) and with the tab hidden.
  useEffect(() => {
    const el = box.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver((entries) => {
      const visible = entries.some((e) => e.isIntersecting)
      setInView(visible)
      if (!visible) stopTour(false)
    })
    io.observe(el)
    return () => io.disconnect()
  }, [stopTour])

  useEffect(() => {
    const onVisibility = () => setPageHidden(document.hidden)
    document.addEventListener('visibilitychange', onVisibility)
    return () => document.removeEventListener('visibilitychange', onVisibility)
  }, [])

  useEffect(() => {
    if (reduce) stopTour(false)
  }, [reduce, stopTour])

  // Focus ring only when the viewer was reached with the keyboard (model-viewer's inner focus has no tokens).
  useEffect(() => {
    let kbd = false
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Tab') kbd = true
    }
    const onPointer = () => {
      kbd = false
    }
    const mv = mvRef.current
    const onFocus = () => setKbdFocus(kbd)
    const onBlur = () => setKbdFocus(false)
    document.addEventListener('keydown', onKey, true)
    document.addEventListener('pointerdown', onPointer, true)
    mv?.addEventListener('focusin', onFocus)
    mv?.addEventListener('focusout', onBlur)
    return () => {
      document.removeEventListener('keydown', onKey, true)
      document.removeEventListener('pointerdown', onPointer, true)
      mv?.removeEventListener('focusin', onFocus)
      mv?.removeEventListener('focusout', onBlur)
    }
  }, [defined])

  useEffect(
    () => () => {
      window.clearTimeout(holdTimer.current)
      window.clearTimeout(tourTimer.current)
    },
    [],
  )

  const fullscreen = () => {
    const fail = () => announce(t('landing.bar.say.fullFail'))
    try {
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => {})
      else if (box.current) box.current.requestFullscreen().then(() => announce(t('landing.bar.say.fullOn')), fail)
    } catch {
      fail()
    }
  }

  const act = (a: BarAction) => {
    if (a === 'auto') {
      setAuto(!auto)
      announce(t(auto ? 'landing.bar.say.autoOff' : 'landing.bar.say.autoOn'))
      return
    }
    if (a === 'fullscreen') return fullscreen()
    if (a === 'reset') {
      setView('general', true)
      return announce(t('landing.bar.say.reset'))
    }
    stopTour(false)
    setPressed(null)
    const mv = mvRef.current
    if (!isModelViewerReady(mv)) return
    if (a === 'rotate') {
      const o = mv.getCameraOrbit()
      const c = mv.getCameraTarget()
      const r2 = (v: number) => Number(v.toFixed(2))
      void goTo({ target: [r2(c.x), r2(c.y), r2(c.z)], orbit: [r2((o.theta * 180) / Math.PI + 45), r2((o.phi * 180) / Math.PI), r2(o.radius)] }, DECAY)
      return announce(t('landing.bar.say.rotate'))
    }
    mv.zoom(a === 'zoomIn' ? ZOOM_STEPS : -ZOOM_STEPS)
    if (reduce) mv.jumpCameraToGoal()
    announce(t(a === 'zoomIn' ? 'landing.bar.say.zoomIn' : 'landing.bar.say.zoomOut'))
  }

  const onKeyDown = (e: ReactKeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return
    const keys: Record<string, BarAction> = { '+': 'zoomIn', '=': 'zoomIn', '-': 'zoomOut', '0': 'reset', r: 'rotate', R: 'rotate', f: 'fullscreen', F: 'fullscreen' }
    const a = keys[e.key]
    if (a) {
      e.preventDefault()
      act(a)
    }
  }

  const tourStop = tourIndex !== null ? SCENES.templo.tour[tourIndex] : undefined
  const poster = <img src={sc.poster} width={960} height={640} alt={alt} className="size-full object-contain" />

  return (
    <figure className="grid w-full justify-items-center gap-4">
      <div ref={box} className="relative aspect-[4/3] w-full max-w-[760px] sm:aspect-[3/2]">
        {webgl ? (
          <model-viewer
            ref={(el) => {
              mvRef.current = el
            }}
            id={HERO_VIEWER_ID}
            src={sc.webGlb}
            poster={sc.poster}
            alt={alt}
            camera-controls
            disable-pan
            touch-action="pan-y"
            interaction-prompt="none"
            auto-rotate={autoOn}
            auto-rotate-delay="5000"
            rotation-per-second="6deg"
            camera-target={formatTarget(sc.views.general.target)}
            camera-orbit={formatOrbit(sc.views.general.orbit)}
            min-camera-orbit={limits.min}
            max-camera-orbit={limits.max}
            field-of-view={`${HERO_FOV}deg`}
            min-field-of-view={`${HERO_FOV}deg`}
            max-field-of-view={`${HERO_FOV}deg`}
            shadow-intensity="0.7"
            shadow-softness="0.9"
            exposure="1"
            tone-mapping="neutral"
            environment-image="neutral"
            onPointerDown={() => stopTour(true)}
            onKeyDown={onKeyDown}
            className={cn(
              'block size-full rounded-lg bg-transparent outline-none transition-opacity ease-zene',
              swapping ? 'opacity-0 duration-(--duration-out)' : 'opacity-100 duration-(--duration-in)',
              kbdFocus && 'outline-2 outline-offset-2 outline-ring',
            )}
          >
            <div slot="poster" className="absolute inset-0">
              {poster}
            </div>
            <div slot="progress-bar" />
            {defined && shown === 'templo' && !touring ? sc.tags.map((tag) => <TagHotspot key={tag.id} tag={tag} t={t} />) : null}
          </model-viewer>
        ) : (
          poster
        )}
        {tourStop ? (
          <p aria-hidden="true" className="absolute top-3 left-3 z-10 rounded-md border border-input bg-popover px-2.5 py-1.5 text-xs font-medium tabular-nums">
            {t('landing.tour.chip', { n: (tourIndex ?? 0) + 1, total: SCENES.templo.tour.length, name: t(`landing.tour.${tourStop.id}.name`) })}
          </p>
        ) : null}
        {progress !== null && defined ? <LoadingCard label={t('landing.viewer.loading')} value={progress} /> : null}
        {failed ? (
          <Notice tone="destructive" title={t('landing.viewer.error.title')} className="absolute inset-x-4 top-4 z-10">
            {t('landing.viewer.error.body')}
          </Notice>
        ) : null}
        {defined ? <ViewerBar t={t} auto={auto && !reduce} canFullscreen={canFullscreen} controls={HERO_VIEWER_ID} onAction={act} /> : null}
      </div>
      {defined ? (
        <ViewButtons t={t} pressed={pressed} touring={touring} controls={HERO_VIEWER_ID} onView={(v) => setView(v)} onTour={toggleTour} />
      ) : null}
      <figcaption className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-xs font-medium text-muted-foreground">
        <span aria-hidden="true" className="size-1.5 bg-muted-foreground" />
        <span>{webgl ? t('landing.viewer.caption') : t('landing.viewer.noWebgl')}</span>
        <span aria-hidden="true">·</span>
        <span className="text-foreground">{name}</span>
      </figcaption>
      {defined ? <p className="-mt-2 text-sm text-muted-foreground">{t('landing.viewer.help')}</p> : null}
    </figure>
  )
}

function LoadingCard({ label, value }: { label: string; value: number }) {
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
