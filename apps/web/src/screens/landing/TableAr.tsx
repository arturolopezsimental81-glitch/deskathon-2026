// «Ponlo en tu mesa»: an honest simulation of the AR view (its sign says so) next to the QR and the link
// to the real AR page. The second viewer is created only when the section is about to scroll in. The
// size control scales the world the other way (tableCamera): model-viewer 4.4 fails if `scale` changes
// after load.

import { Button, cn } from '@zene/ui'
import { Box, Info, Smartphone } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { Translate } from '../../lib/i18n.ts'
import { isModelViewerReady, loadModelViewer } from '../../lib/model-viewer.ts'
import { useReducedMotion } from './motion.tsx'
import { QrImage } from './QrImage.tsx'
import { AR_URL, formatTarget, TABLE, tableCamera, tableSize } from './scenes.ts'
import { Section, SectionHead } from './Section.tsx'
import { useSeen } from './Trust.tsx'

type ArState = 'search' | 'found' | 'placed'

const SEARCH_MS = 2400
const LAND_MS = 440
const LANDED_SHADOW = 0.9
const NEAR_MARGIN = '400px 0px'

export function TableAr({ t, announce }: { t: Translate; announce: (m: string) => void }) {
  const reduce = useReducedMotion()
  const section = useRef<HTMLDivElement | null>(null)
  const mvRef = useRef<HTMLElement | null>(null)
  const [near, setNear] = useState(typeof IntersectionObserver === 'undefined')
  const [ready, setReady] = useState(false)
  const [state, setState] = useState<ArState>('found')
  const [size, setSize] = useState(100)
  const [landed, setLanded] = useState(false)
  const { ref: screenRef, seen } = useSeen<HTMLDivElement>(0.6)
  const searched = useRef(false)
  const { w, d } = tableSize(size)
  const full = tableSize(100)

  // The viewer exists only near the section.
  useEffect(() => {
    const el = section.current
    if (!el || near) return
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        io.disconnect()
        setNear(true)
      }
    }, { rootMargin: NEAR_MARGIN })
    io.observe(el)
    return () => io.disconnect()
  }, [near])

  useEffect(() => {
    if (!near) return
    let alive = true
    void loadModelViewer().then((ok) => alive && ok && setReady(true))
    return () => {
      alive = false
    }
  }, [near])

  // The search runs once when the phone comes into view; with reduced motion the table is found already.
  useEffect(() => {
    if (!seen || searched.current) return
    searched.current = true
    if (reduce) return
    setState('search')
    const timer = window.setTimeout(() => setState((s) => (s === 'search' ? 'found' : s)), SEARCH_MS)
    return () => window.clearTimeout(timer)
  }, [seen, reduce])

  useEffect(() => {
    if (reduce) setState((s) => (s === 'search' ? 'found' : s))
  }, [reduce])

  // Size: camera target and distance divided by the scale, at once.
  useEffect(() => {
    const mv = mvRef.current
    if (!mv || !ready) return
    const cam = tableCamera(size)
    mv.setAttribute('min-camera-orbit', `auto 45deg ${cam.radius}m`)
    mv.setAttribute('max-camera-orbit', `auto 75deg ${cam.radius}m`)
    mv.setAttribute('camera-target', formatTarget(cam.target))
    if (isModelViewerReady(mv)) {
      const o = mv.getCameraOrbit()
      mv.setAttribute('camera-orbit', `${o.theta}rad ${o.phi}rad ${cam.radius}m`)
      mv.jumpCameraToGoal()
    } else {
      mv.setAttribute('camera-orbit', `20deg 62deg ${cam.radius}m`)
    }
  }, [size, ready])

  // The model's shadow comes up while it lands (0 to 0.9 in 440 ms, cubic out).
  useEffect(() => {
    const mv = mvRef.current
    if (!mv) return
    if (!landed) {
      mv.setAttribute('shadow-intensity', '0')
      return
    }
    if (reduce) {
      mv.setAttribute('shadow-intensity', String(LANDED_SHADOW))
      return
    }
    let raf = 0
    let t0 = 0
    const tick = (now: number) => {
      if (!t0) t0 = now
      const p = Math.min((now - t0) / LAND_MS, 1)
      mv.setAttribute('shadow-intensity', (LANDED_SHADOW * (1 - Math.pow(1 - p, 3))).toFixed(3))
      if (p < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [landed, reduce])

  const togglePlace = () => {
    if (state === 'placed') {
      setState('found')
      setLanded(false)
      return announce(t('landing.table.say.removed'))
    }
    searched.current = true
    setState('placed')
    setLanded(true)
    announce(t('landing.table.say.placed'))
  }

  const hint = t(`landing.table.hint.${state}`)
  const lead = t('landing.table.lead', { w: full.w, d: full.d })
  const arLabel = AR_URL.replace('https://', '')

  return (
    <Section id="landing-table" surface="card">
      <SectionHead id="landing-table" title={t('landing.table.title')} lead={lead} />
      <div ref={section} className="grid justify-items-center gap-12 lg:grid-cols-[340px_minmax(0,1fr)] lg:items-center lg:justify-items-stretch lg:gap-16">
        <div className="grid w-[340px] max-w-full gap-3 rounded-xl border bg-background p-3">
          <span aria-hidden="true" className="h-1.5 w-14 justify-self-center rounded-sm bg-secondary" />
          <div
            ref={screenRef}
            role="group"
            aria-roledescription={t('landing.table.role')}
            aria-label={t('landing.table.label')}
            aria-describedby="landing-table-sim"
            className="relative isolate aspect-[3/4] overflow-hidden rounded-lg border bg-background"
          >
            <span aria-hidden="true" className="absolute inset-x-[-30%] top-[40%] bottom-[-24%] origin-top border-t border-input bg-secondary [transform:perspective(420px)_rotateX(52deg)]" />
            <span
              aria-hidden="true"
              className={cn(
                'absolute top-[64%] left-1/2 z-10 -mt-[62px] -ml-[62px] grid size-[124px] place-items-center rounded-full border-2 [transform:perspective(420px)_rotateX(62deg)] transition-opacity duration-(--duration-in) ease-zene',
                state === 'search' && 'border-foreground opacity-55 motion-safe:animate-[landing-scan_1.2s_cubic-bezier(0.37,0,0.63,1)_2_alternate]',
                state === 'found' && 'border-primary opacity-100',
                state === 'placed' && 'border-primary opacity-0 duration-(--duration-out)',
              )}
            >
              <span className={cn('size-2.5 rounded-full', state === 'search' ? 'bg-foreground' : 'bg-primary')} />
            </span>
            {near && ready ? (
              <model-viewer
                ref={(el) => {
                  mvRef.current = el
                }}
                src={TABLE.arGlb}
                alt={t('landing.table.alt')}
                camera-controls
                disable-zoom
                disable-pan
                touch-action="pan-y"
                interaction-prompt="none"
                field-of-view="30deg"
                min-field-of-view="30deg"
                max-field-of-view="30deg"
                shadow-intensity="0"
                shadow-softness="0.5"
                exposure="1"
                tone-mapping="neutral"
                environment-image="neutral"
                inert={!landed}
                className={cn(
                  'absolute inset-0 z-20 size-full bg-transparent',
                  landed
                    ? 'translate-y-0 opacity-100 transition-[opacity,translate] duration-[calc(var(--duration-in)*2)] ease-zene'
                    : 'pointer-events-none -translate-y-7 opacity-0 transition-opacity duration-(--duration-out) ease-zene',
                )}
              />
            ) : null}
            <p id="landing-table-sim" className="absolute inset-x-3 top-3 z-30 flex items-start gap-2 rounded-md border border-input bg-popover px-2.5 py-2 text-[13px] leading-[18px] font-medium text-pretty">
              <Info className="mt-px size-4 flex-none text-primary" aria-hidden="true" />
              {t('landing.table.sim')}
            </p>
            <p className="absolute inset-x-3 bottom-3 z-30 flex items-start justify-center gap-2 rounded-md border border-input bg-popover px-2.5 py-2 text-[13px] leading-[18px]">
              <Smartphone
                aria-hidden="true"
                className={cn('mt-px size-4 flex-none', state === 'search' && 'motion-safe:animate-[landing-tilt_0.6s_cubic-bezier(0.37,0,0.63,1)_4_alternate]')}
              />
              {hint}
            </p>
          </div>
          <Button variant="secondary" className="w-full" aria-controls="landing-table-size" onClick={togglePlace}>
            <Box aria-hidden="true" />
            {state === 'placed' ? t('landing.table.remove') : t('landing.table.place')}
          </Button>
          <div className="grid grid-cols-[1fr_auto] items-center gap-x-3">
            <label htmlFor="landing-table-size" className="text-sm font-medium">
              {t('landing.table.size')}
            </label>
            <output htmlFor="landing-table-size" className="text-sm text-muted-foreground tabular-nums">
              {t('landing.table.sizeValue', { pct: size, w, d })}
            </output>
            <input
              id="landing-table-size"
              type="range"
              min={TABLE.minScale}
              max={TABLE.maxScale}
              step={TABLE.step}
              value={size}
              aria-valuetext={t('landing.table.sizeText', { pct: size, w, d })}
              onChange={(e) => setSize(Number(e.target.value))}
              className="col-span-2 h-11 w-full cursor-pointer accent-primary"
            />
          </div>
        </div>
        <div className="grid w-full max-w-[560px] content-center justify-items-start gap-6 lg:max-w-[440px]">
          <div className="flex items-center gap-4">
            <QrImage url={AR_URL} label={t('share.qr', { url: arLabel })} size={128} />
            <div className="grid min-w-0 gap-1">
              <p className="text-sm font-medium">{t('share.scan')}</p>
              <p className="text-sm text-muted-foreground">{t('landing.table.scanHint')}</p>
            </div>
          </div>
          <a href={AR_URL} className="inline-flex min-h-11 items-center gap-2 font-medium text-primary underline-offset-4 hover:underline">
            <Box className="size-4" aria-hidden="true" />
            {t('landing.table.openAr')}
          </a>
          <p className="text-sm text-muted-foreground">{t('landing.table.same')}</p>
        </div>
      </div>
    </Section>
  )
}
