// «Lo revisan antes de dártelo»: the real run of the temple in the evals (45 pieces, 2 overlapping pieces
// rejected and fixed) builds up step by step when it comes into view, and three facts. The timeline
// keeps its height while it builds, so nothing jumps. Without motion it is complete from the start.

import { AgentTimeline, Button, Card, cn, type TimelineStep } from '@zene/ui'
import { RotateCcw } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { Lang, Translate } from '../../lib/i18n.ts'
import { timelineLabels } from '../../lib/ui-labels.ts'
import { Reveal, useCountUp, useReducedMotion } from './motion.tsx'
import { Section, SectionHead } from './Section.tsx'

/** Pause between steps: reads like a timed log. */
const STEP_BEAT_MS = 600
const STEP_COUNT = 4

// Static class lists (Tailwind cannot build them at runtime): index = steps already shown.
const HIDE_FROM = [
  '[&_li]:opacity-0 [&_li]:translate-y-2',
  '[&_li:nth-child(n+2)]:opacity-0 [&_li:nth-child(n+2)]:translate-y-2',
  '[&_li:nth-child(n+3)]:opacity-0 [&_li:nth-child(n+3)]:translate-y-2',
  '[&_li:nth-child(n+4)]:opacity-0 [&_li:nth-child(n+4)]:translate-y-2',
  '',
] as const
const ARMED = '[&_li]:animate-none [&_li]:transition-[opacity,translate] [&_li]:duration-[calc(var(--duration-in)*1.5)] [&_li]:ease-zene'

/** True once the element has been on screen (one shot). True from the start without IntersectionObserver. */
export function useSeen<T extends HTMLElement>(threshold: number) {
  const ref = useRef<T | null>(null)
  const [seen, setSeen] = useState(typeof IntersectionObserver === 'undefined')
  useEffect(() => {
    const el = ref.current
    if (!el || seen) return
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          io.disconnect()
          setSeen(true)
        }
      },
      { threshold, rootMargin: '100000px 0px 0px 0px' },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [seen, threshold])
  return { ref, seen }
}

function Fact({ big, count, active, text }: { big: string; count?: number; active: boolean; text: string }) {
  const n = useCountUp(count ?? 0, active && count !== undefined)
  return (
    <>
      <p aria-hidden="true" className="font-display text-4xl font-semibold tracking-[-0.035em] tabular-nums">
        {count !== undefined ? n : big}
      </p>
      <p className="text-base text-pretty sm:text-lg">{text}</p>
    </>
  )
}

export function Trust({ t, lang }: { t: Translate; lang: Lang }) {
  const reduce = useReducedMotion()
  const { ref: tlRef, seen } = useSeen<HTMLDivElement>(0.5)
  const { ref: factsRef, seen: factsSeen } = useSeen<HTMLUListElement>(0.3)
  // null: static (complete). A number: steps shown so far while it builds.
  const [shown, setShown] = useState<number | null>(null)
  const [run, setRun] = useState(0)
  const armed = !reduce && typeof IntersectionObserver !== 'undefined'

  useEffect(() => {
    if (!armed || !seen) {
      setShown(null)
      return
    }
    let k = 0
    setShown(0)
    const first = requestAnimationFrame(() => setShown(1))
    const timer = window.setInterval(() => {
      k += 1
      setShown(Math.min(k + 1, STEP_COUNT))
      if (k + 1 >= STEP_COUNT) window.clearInterval(timer)
    }, STEP_BEAT_MS)
    return () => {
      cancelAnimationFrame(first)
      window.clearInterval(timer)
    }
  }, [armed, seen, run])

  const steps: TimelineStep[] = [
    { id: 'plan', agent: 'Planificador', time: '20:41', message: t('landing.trust.plan'), kind: 'normal' },
    { id: 'reject', agent: 'Revisor', time: '20:42', message: t('landing.trust.reject'), kind: 'rejected' },
    { id: 'fix', agent: 'Constructor', time: '20:42', message: t('landing.trust.fix'), kind: 'corrected' },
    { id: 'done', agent: 'Revisor', time: '20:43', message: t('landing.trust.done'), kind: 'done' },
  ]
  const facts = [
    { big: '97', count: 97, text: t('landing.trust.fact.models') },
    { big: '5', count: 5, text: t('landing.trust.fact.rules') },
    { big: '1–4 ¢', text: t('landing.trust.fact.cost') },
  ]

  return (
    <Section id="landing-trust" surface="background">
      <div className="grid items-start gap-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:gap-16">
        <SectionHead id="landing-trust" title={t('landing.trust.title')} lead={t('landing.trust.lead')} className="mb-0 sm:mb-0" />
        <Reveal className="max-w-[560px] lg:max-w-none">
          <div ref={tlRef}>
            <Card className="grid justify-items-start gap-2 p-4">
              <div className={cn('w-full', armed && shown !== null && ARMED, shown !== null && HIDE_FROM[Math.min(shown, STEP_COUNT)])}>
                <AgentTimeline steps={steps} live={false} labels={{ ...timelineLabels(t, lang), list: t('landing.trust.list') }} />
              </div>
              {armed ? (
                <Button variant="ghost" onClick={() => setRun((r) => r + 1)}>
                  <RotateCcw aria-hidden="true" />
                  {t('landing.trust.replay')}
                </Button>
              ) : null}
            </Card>
          </div>
        </Reveal>
      </div>
      <ul ref={factsRef} className="mt-12 grid max-w-[480px] md:mt-16 md:max-w-none md:grid-cols-3 md:gap-8">
        {facts.map((f, i) => (
          <Reveal as="li" key={f.big} index={i} className="grid content-start gap-3 border-t py-6 md:pb-0">
            <Fact big={f.big} count={f.count} active={factsSeen} text={f.text} />
          </Reveal>
        ))}
      </ul>
    </Section>
  )
}
