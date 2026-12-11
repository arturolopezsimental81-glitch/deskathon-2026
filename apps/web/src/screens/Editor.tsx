// Editor /c/:id?key=… (RF-FE-02, RF-FE-04, RF-UX-01 to RF-UX-03, RF-UX-05, RF-UX-06, RF-UX-10).
// Conversation and agents' timeline on the left, the live scene on the right, the share card at the end.
// The timeline is polled from the API every 2 s while a version is being built.

import { AgentTimeline, Button, EditorLayout, GenerationProgress, Logo, Notice, PromptBox, ShareCard } from '@zene/ui'
import QRCode from 'qrcode'
import type { SceneViewHandle } from '@zene/viewer'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Api, SceneEvent, SceneVersion } from '../lib/api.ts'
import { createCapturer } from '../lib/capture.ts'
import { useDictation } from '../lib/dictation.ts'
import { recallScene, rememberScene, type SceneMemory } from '../lib/scene-memory.ts'
import { progressOf, toTimelineSteps, workState } from '../lib/timeline.ts'
import { SceneModel } from './SceneModel.tsx'

const POLL_MS = 2000
const COPIED_MS = 2000
// Gives the camera rig a few frames to frame the scene before the capture.
const CAPTURE_DELAY_MS = 800

interface Message {
  id: string
  text: string
}

function Bubble({ text }: { text: string }) {
  return <p className="ml-auto max-w-[85%] rounded-lg bg-secondary px-3 py-2 text-sm text-foreground">{text}</p>
}

export function Editor({ api, id, editKey }: { api: Api; id: string; editKey: string }) {
  // The tab that created the scene remembers its slug; any other tab or device asks the API once.
  const [memory, setMemory] = useState<SceneMemory | null>(() => recallScene(id))
  useEffect(() => {
    if (memory) return
    let cancelled = false
    void api.getSceneById(id).then((r) => {
      if (cancelled || !r.ok) return
      const found = { slug: r.value.slug, prompt: r.value.prompt }
      rememberScene(id, found)
      setMemory(found)
    })
    return () => {
      cancelled = true
    }
  }, [api, id, memory])
  const shareUrl = memory ? `${window.location.origin}/s/${memory.slug}` : null
  const [events, setEvents] = useState<SceneEvent[]>([])
  const [latest, setLatest] = useState<SceneVersion | null>(null)
  const [sinceId, setSinceId] = useState(-1)
  const [messages, setMessages] = useState<Message[]>([])
  const [draft, setDraft] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | undefined>()
  const [loadError, setLoadError] = useState<string | undefined>()
  const [copied, setCopied] = useState(false)
  const [qr, setQr] = useState<string | null>(null)
  const shareRef = useRef<HTMLDivElement>(null)
  const viewerRef = useRef<SceneViewHandle>(null)
  const dictation = useDictation(setDraft)

  const state = workState(events, sinceId)
  const progress = progressOf(events, sinceId)

  // W-2: once a ready version is on screen, save its capture (once per version).
  const capture = useMemo(() => createCapturer((version, image) => api.saveScreenshot(id, editKey, version, image)), [api, id, editKey])
  const current = useRef({ state, latest })
  current.current = { state, latest }
  const onModelReady = useCallback(
    (url: string) => {
      setTimeout(() => {
        const { state: now, latest: shown } = current.current
        if (now !== 'ready' || !shown || shown.web_glb !== url || !editKey) return
        // The stage color of the current theme, so the capture does not float on nothing.
        const stage = getComputedStyle(document.documentElement).getPropertyValue('--stage').trim() || undefined
        void capture(shown.version, () => viewerRef.current?.screenshot(stage) ?? null)
      }, CAPTURE_DELAY_MS)
    },
    [capture, editKey],
  )

  const refresh = useCallback(async () => {
    const [ev, ver] = await Promise.all([api.getEvents(id), api.getVersions(id)])
    if (!ev.ok) {
      setLoadError(ev.message)
      return
    }
    setLoadError(undefined)
    setEvents(ev.value)
    if (ver.ok) setLatest(ver.value[0] ?? null)
  }, [api, id])

  // Poll while a version is being built; stop once it is ready or failed.
  useEffect(() => {
    void refresh()
    if (state !== 'working') return
    const timer = setInterval(() => void refresh(), POLL_MS)
    return () => clearInterval(timer)
  }, [refresh, state])

  useEffect(() => {
    if (!shareUrl) return
    QRCode.toString(shareUrl, { type: 'svg', margin: 1, color: { dark: '#000000', light: '#ffffff' } }).then(setQr, () => setQr(null))
  }, [shareUrl])

  const send = async (text: string) => {
    if (dictation.dictating) dictation.stop()
    setSending(true)
    setError(undefined)
    const lastSeen = events[events.length - 1]?.id ?? -1
    const r = await api.sendMessage(id, editKey, text)
    setSending(false)
    if (!r.ok) {
      setError(r.message)
      return
    }
    setMessages((m) => [...m, { id: r.value.message_id, text }])
    setDraft('')
    setSinceId(lastSeen)
  }

  const copy = async () => {
    if (!shareUrl) return
    try {
      await navigator.clipboard.writeText(shareUrl)
      setCopied(true)
      setTimeout(() => setCopied(false), COPIED_MS)
    } catch {
      setCopied(false)
    }
  }

  const exportGlb = () => {
    if (!latest?.export_glb) return
    const a = document.createElement('a')
    a.href = latest.export_glb
    a.download = `${memory?.slug ?? 'escena'}.glb`
    a.click()
  }

  if (!editKey) {
    return (
      <main className="mx-auto grid max-w-xl gap-4 px-4 py-16">
        <Notice tone="destructive" title="Este enlace no sirve para editar">
          Abre el enlace de edición que recibiste al crear la escena.
        </Notice>
      </main>
    )
  }

  const working = state === 'working'
  const version = latest?.version ?? 1
  const steps = toTimelineSteps(events)

  return (
    <EditorLayout
      header={
        <div className="flex h-12 items-center gap-3">
          <a href="/" aria-label="Ir al inicio">
            <Logo size={24} />
          </a>
          <span className="ml-auto text-sm text-muted-foreground">{working ? 'Armando tu escena…' : `Versión ${version}`}</span>
        </div>
      }
      conversation={
        <div className="grid gap-4 pb-4">
          <Notice title="Guarda este enlace">Es el único para editar tu escena. El de compartir no deja hacer cambios.</Notice>
          {memory ? <Bubble text={memory.prompt} /> : null}
          {messages.map((m) => (
            <Bubble key={m.id} text={m.text} />
          ))}
          {loadError ? <Notice tone="destructive" title="No pudimos leer tu escena">{loadError}</Notice> : null}
          <AgentTimeline steps={steps} />
          {working ? (
            <GenerationProgress
              step={progress.step}
              percent={progress.percent}
              rejection={progress.rejected ? 'El Revisor encontró un problema, corrigiendo…' : undefined}
            />
          ) : null}
          {state === 'failed' ? (
            <Notice tone="destructive" title="No pudimos terminar la escena">
              Intenta de nuevo con otro mensaje o cambia el pedido.
            </Notice>
          ) : null}
          {state === 'ready' && shareUrl ? (
            <div ref={shareRef}>
              <ShareCard
                url={shareUrl}
                onCopy={() => void copy()}
                copied={copied}
                qr={qr ? <span className="block size-32 [&>svg]:size-full" dangerouslySetInnerHTML={{ __html: qr }} /> : undefined}
                onWalk={memory ? () => window.open(`/s/${memory.slug}`, '_blank', 'noopener') : undefined}
                onViewAr={memory ? () => window.open(`/ar/${memory.slug}`, '_blank', 'noopener') : undefined}
                onExport={latest?.export_glb ? exportGlb : undefined}
                versionNote={version > 1 ? `Versión ${version} lista. El enlace no cambia.` : undefined}
              />
            </div>
          ) : null}
          {state === 'ready' && !shareUrl ? (
            <Notice title="Tu escena está lista">Abre el enlace para compartir que recibiste al crearla.</Notice>
          ) : null}
          {state === 'ready' && messages.length === 0 && version === 1 ? (
            <p className="text-sm text-muted-foreground">Puedes pedir cambios: «agrega árboles alrededor de la plaza».</p>
          ) : null}
        </div>
      }
      composer={
        <PromptBox
          value={draft}
          onChange={(v) => {
            setDraft(v)
            if (error) setError(undefined)
          }}
          onSubmit={(v) => void send(v)}
          onDictate={dictation.supported ? () => (dictation.dictating ? dictation.stop() : dictation.start(draft)) : undefined}
          dictating={dictation.dictating}
          sending={sending}
          disabled={working || (state === 'failed' && version === 1)}
          error={error}
          label="Pide un cambio"
          placeholder={working ? 'Esperando a que termine esta versión…' : 'Pide un cambio: «mueve el altar al centro»'}
          sendLabel="Pedir cambio"
        />
      }
      stage={<SceneModel url={latest?.web_glb ?? null} className="size-full" viewerRef={viewerRef} onReady={onModelReady} />}
      phoneActions={
        state === 'ready' && memory ? (
          <>
            <Button variant="secondary" onClick={() => window.location.assign(`/ar/${memory.slug}`)}>
              Ver en AR
            </Button>
            <Button onClick={() => shareRef.current?.scrollIntoView({ behavior: 'smooth' })}>Compartir</Button>
          </>
        ) : null
      }
    />
  )
}
