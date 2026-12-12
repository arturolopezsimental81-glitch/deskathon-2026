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
import { LoadingCard, TagHotspot, useKeyboardFocus, ViewButtons, ViewerBar, type BarAction } from './ViewerParts.tsx'

export const HERO_VIEWER_ID = 'landing-viewer'
const DECAY = 110
const TOUR_DECAY = 260
const TOUR_DWELL_MS = 3400
const HOLD_MS = 1200
const FADE_OUT_MS = 150
const ZOOM_STEPS = 3
// On xl the canvas is taller than the old 3:2 frame (429 px high next to the box). The field of view grows
// with it so the scene starts at the size it had there, and only zooming in uses the extra room.
const XL_QUERY = '(min-width: 1280px)'
const OLD_FRAME_PX = 429
const wideFov = (height: number) => (2 * Math.atan((height / OLD_FRAME_PX) * Math.tan((HERO_FOV * Math.PI) / 360)) * 180) / Math.PI
// The wide canvas is xl:h-[740px]. Starting from its field of view (not the old frame's) avoids a first
// frame where the scene shows big and then shrinks once the ResizeObserver measures the canvas.
const WIDE_CANVAS_PX = 740
const firstFov = () =>
  typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia(XL_QUERY).matches
    ? Number(wideFov(WIDE_CANVAS_PX).toFixed(1))
    : HERO_FOV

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
  const [fov, setFov] = useState(firstFov)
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

  const kbdFocus = useKeyboardFocus(mvRef, defined)

  useEffect(() => {
    const el = box.current
    if (!el || typeof ResizeObserver === 'undefined' || typeof window.matchMedia !== 'function') return
    const mq = window.matchMedia(XL_QUERY)
    const update = () => setFov(mq.matches && el.clientHeight > OLD_FRAME_PX ? Number(wideFov(el.clientHeight).toFixed(1)) : HERO_FOV)
    const ro = new ResizeObserver(update)
    ro.observe(el)
    mq.addEventListener('change', update)
    update()
    return () => {
      ro.disconnect()
      mq.removeEventListener('change', update)
    }
  }, [])

  // The viewer fills the hero, so a plain mouse wheel over it scrolls the page instead of zooming.
  // Ctrl + wheel (and a trackpad pinch, which arrives as one) still zooms, and so does any wheel in
  // fullscreen. Stopping the event in the capture phase keeps it from reaching model-viewer without
  // calling preventDefault, so the browser scrolls as usual. Dragging, touch and the bar are untouched.
  useEffect(() => {
    const el = box.current
    if (!el) return
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey || document.fullscreenElement) return
      e.stopPropagation()
    }
    el.addEventListener('wheel', onWheel, { capture: true })
    return () => el.removeEventListener('wheel', onWheel, { capture: true })
  }, [])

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
  const poster = <img src={sc.poster} width={960} height={640} alt={alt} className="size-full object-contain xl:absolute xl:inset-0 xl:m-auto xl:h-[429px] xl:w-auto" />

  return (
    <figure className="grid w-full justify-items-center gap-4 xl:relative xl:block xl:h-full">
      <div ref={box} className="relative aspect-[4/3] w-full max-w-[760px] sm:aspect-[3/2] xl:absolute xl:inset-x-0 xl:top-[220px] xl:h-[740px] xl:aspect-auto xl:max-w-none">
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
            field-of-view={`${fov}deg`}
            min-field-of-view={`${fov}deg`}
            max-field-of-view={`${fov}deg`}
            shadow-intensity="0.7"
            shadow-softness="0.9"
            exposure="1"
            tone-mapping="neutral"
            environment-image="neutral"
            onPointerDown={() => stopTour(true)}
            onKeyDown={onKeyDown}
            className={cn(
              'block size-full rounded-lg bg-transparent outline-none transition-opacity ease-zene',
              // Wide screens: the scene fades out at its edges instead of being cut by the frame.
              'xl:[mask-composite:intersect] xl:[mask-image:linear-gradient(to_right,transparent,black_34%),linear-gradient(to_bottom,transparent,black_12%,black_78%,transparent_94%)]',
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
        {defined ? <ViewerBar t={t} auto={auto && !reduce} canFullscreen={canFullscreen} controls={HERO_VIEWER_ID} onAction={act} className="xl:bottom-[162px]" /> : null}
      </div>
      <div className="grid justify-items-center gap-4 xl:absolute xl:bottom-[114px] xl:left-1/2 xl:w-max xl:-translate-x-1/2">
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
      </div>
    </figure>
  )
}
