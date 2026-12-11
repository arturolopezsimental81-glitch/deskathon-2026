// Dictation with the browser's Web Speech API (RF-UX-04). Optional: typing always works.

import { useCallback, useEffect, useRef, useState } from 'react'

interface RecognitionResult {
  0: { transcript: string }
  isFinal: boolean
}
interface RecognitionEvent {
  resultIndex: number
  results: ArrayLike<RecognitionResult>
}
interface Recognition {
  lang: string
  continuous: boolean
  interimResults: boolean
  onresult: ((e: RecognitionEvent) => void) | null
  onend: (() => void) | null
  onerror: (() => void) | null
  start(): void
  stop(): void
}
type RecognitionCtor = new () => Recognition

function recognitionCtor(): RecognitionCtor | null {
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor }
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null
}

/** Appends what the person says to the text, live. `supported` is false when the browser has no dictation. */
export function useDictation(onText: (text: string) => void) {
  const [dictating, setDictating] = useState(false)
  const rec = useRef<Recognition | null>(null)
  const base = useRef('')
  const onTextRef = useRef(onText)
  onTextRef.current = onText
  const supported = typeof window !== 'undefined' && recognitionCtor() !== null

  const stop = useCallback(() => {
    rec.current?.stop()
  }, [])

  const start = useCallback(
    (current: string) => {
      const Ctor = recognitionCtor()
      if (!Ctor) return
      const r = new Ctor()
      r.lang = document.documentElement.lang || 'es-MX'
      r.continuous = true
      r.interimResults = true
      base.current = current.trim()
      r.onresult = (e) => {
        let heard = ''
        for (let i = 0; i < e.results.length; i++) heard += e.results[i]?.[0].transcript ?? ''
        onTextRef.current([base.current, heard.trim()].filter(Boolean).join(' '))
      }
      r.onend = () => setDictating(false)
      r.onerror = () => setDictating(false)
      rec.current = r
      r.start()
      setDictating(true)
    },
    [],
  )

  useEffect(() => () => rec.current?.stop(), [])

  return { supported, dictating, start, stop }
}
