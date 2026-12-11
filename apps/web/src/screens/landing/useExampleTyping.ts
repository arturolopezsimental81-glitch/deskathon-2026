// «Usar este ejemplo» types the sentence into the hero box in 480 ms once the scroll is over. If the
// person types, touches the box or sends, the typing completes at once; a chip or another example cancels
// it and wins.

import { useCallback, useEffect, useMemo, useRef } from 'react'
import { SCROLL_WAIT_MS, TYPE_MS, typedText } from './examples.ts'

interface Job {
  full: string
  raf: number
  timer: number
  onScrollEnd?: () => void
  onDone?: () => void
}

export function useExampleTyping(setValue: (value: string) => void) {
  const job = useRef<Job | null>(null)
  const setRef = useRef(setValue)
  setRef.current = setValue

  const clear = useCallback(() => {
    const j = job.current
    if (!j) return
    cancelAnimationFrame(j.raf)
    window.clearTimeout(j.timer)
    if (j.onScrollEnd) window.removeEventListener('scrollend', j.onScrollEnd)
    job.current = null
  }, [])

  /** Finishes the typing now. Returns the full text, or null when nothing was being typed. */
  const complete = useCallback((): string | null => {
    const j = job.current
    if (!j) return null
    clear()
    setRef.current(j.full)
    j.onDone?.()
    return j.full
  }, [clear])

  const start = useCallback(
    (full: string, waitForScroll: boolean, onDone?: () => void) => {
      clear()
      const j: Job = { full, raf: 0, timer: 0, onDone }
      job.current = j
      setRef.current('')
      const run = () => {
        if (job.current !== j) return
        if (j.onScrollEnd) window.removeEventListener('scrollend', j.onScrollEnd)
        j.onScrollEnd = undefined
        window.clearTimeout(j.timer)
        let t0 = 0
        const tick = (now: number) => {
          if (job.current !== j) return
          if (!t0) t0 = now
          const p = Math.min((now - t0) / TYPE_MS, 1)
          setRef.current(typedText(full, p))
          if (p < 1) {
            j.raf = requestAnimationFrame(tick)
            return
          }
          job.current = null
          onDone?.()
        }
        j.raf = requestAnimationFrame(tick)
      }
      if (!waitForScroll) return run()
      j.onScrollEnd = run
      window.addEventListener('scrollend', run)
      j.timer = window.setTimeout(run, SCROLL_WAIT_MS)
    },
    [clear],
  )

  useEffect(() => clear, [clear])

  return useMemo(() => ({ start, complete, cancel: clear, isTyping: () => job.current !== null }), [start, complete, clear])
}
