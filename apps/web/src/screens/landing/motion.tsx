// Landing motion (mockup notes, «Movimiento»): only transform and opacity, the token curve and multiples
// of --duration-in. Nothing hides content until JavaScript has checked it can animate: without
// IntersectionObserver, with reduced motion or if an effect throws, everything shows in its final state.

import { useEffect, useRef, useState, type CSSProperties, type ElementType, type ReactNode } from 'react'

/** Stagger between pieces that enter together, and the most steps it adds up to. */
export const REVEAL_STAGGER_MS = 70
export const REVEAL_MAX_STEPS = 5
/** Entrance of the hero pieces, one after the other. */
export const HERO_STAGGER_MS = 60

const REDUCE_QUERY = '(prefers-reduced-motion: reduce)'

export const prefersReducedMotion = () => typeof matchMedia === 'function' && matchMedia(REDUCE_QUERY).matches

/** Live value of prefers-reduced-motion: if the person turns it on with the page open, motion stops. */
export function useReducedMotion(): boolean {
  const [reduce, setReduce] = useState(prefersReducedMotion)
  useEffect(() => {
    if (typeof matchMedia !== 'function') return
    const mq = matchMedia(REDUCE_QUERY)
    const onChange = () => setReduce(mq.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])
  return reduce
}

/** Delay of the k-th piece that enters at the same time. */
export const revealDelay = (index: number) => Math.min(Math.max(index, 0), REVEAL_MAX_STEPS) * REVEAL_STAGGER_MS

type RevealState = 'static' | 'hidden' | 'in'

/**
 * Enters once when it scrolls into view: up 12 px and opacity, 440 ms. A piece already on screen at
 * mount stays still. The observer's root reaches far above the viewport, so a jump that skips past a
 * piece (an anchor, the End key) still reveals it.
 */
export function useReveal<T extends HTMLElement>() {
  const ref = useRef<T | null>(null)
  const reduce = useReducedMotion()
  const [state, setState] = useState<RevealState>('static')

  useEffect(() => {
    const el = ref.current
    if (!el || reduce || typeof IntersectionObserver === 'undefined') {
      setState('static')
      return
    }
    try {
      if (el.getBoundingClientRect().top < window.innerHeight) return
      setState('hidden')
      const io = new IntersectionObserver(
        (entries) => {
          if (entries.some((e) => e.isIntersecting)) {
            io.disconnect()
            setState('in')
          }
        },
        { rootMargin: '100000px 0px -8% 0px' },
      )
      io.observe(el)
      return () => io.disconnect()
    } catch {
      setState('static')
    }
  }, [reduce])

  return { ref, state }
}

export function revealStyle(state: RevealState, delayMs = 0): CSSProperties | undefined {
  if (state === 'static') return undefined
  const transition = `opacity calc(var(--duration-in) * 2) var(--ease-out) ${delayMs}ms, transform calc(var(--duration-in) * 2) var(--ease-out) ${delayMs}ms`
  return state === 'hidden' ? { opacity: 0, transform: 'translateY(12px)', transition } : { opacity: 1, transform: 'none', transition }
}

/** A block that enters when it scrolls into view. `index` staggers pieces of the same row. */
export function Reveal({ as, index = 0, className, children }: { as?: ElementType; index?: number; className?: string; children: ReactNode }) {
  const Tag = as ?? 'div'
  const { ref, state } = useReveal<HTMLElement>()
  return (
    <Tag ref={ref} className={className} style={revealStyle(state, revealDelay(index))}>
      {children}
    </Tag>
  )
}

/** Class of a hero piece: CSS-only entrance that always ends visible, skipped with reduced motion. */
export const heroEnter = 'motion-safe:animate-[landing-in_calc(var(--duration-in)*2)_var(--ease-out)_both]'
export const heroDelay = (i: number): CSSProperties => ({ animationDelay: `${i * HERO_STAGGER_MS}ms` })

/** Counts from 0 up to `to` once `active` turns on (900 ms, cubic out). The final value is the default. */
export function useCountUp(to: number, active: boolean, durationMs = 900): number {
  const [value, setValue] = useState(to)
  const reduce = useReducedMotion()
  useEffect(() => {
    if (!active || reduce) {
      setValue(to)
      return
    }
    let raf = 0
    let t0 = 0
    const tick = (now: number) => {
      if (!t0) t0 = now
      const p = Math.min((now - t0) / durationMs, 1)
      setValue(Math.round(to * (1 - Math.pow(1 - p, 3))))
      if (p < 1) raf = requestAnimationFrame(tick)
    }
    setValue(0)
    raf = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(raf)
      setValue(to)
    }
  }, [active, reduce, to, durationMs])
  return value
}
