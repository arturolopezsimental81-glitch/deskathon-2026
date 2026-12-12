// Editor /c/:id?key=… (RF-FE-02, RF-FE-04, RF-UX-01 to RF-UX-03, RF-UX-05, RF-UX-06, RF-UX-10).
// Conversation and agents' timeline on the left, the live scene on the right, the share card at the end.
// The timeline is polled from the API every 2 s while a version is being built.

import { AgentTimeline, Button, EditorLayout, GenerationProgress, Logo, Notice, PromptBox, ShareCard, type TimelineStep } from '@zene/ui'
import QRCode from 'qrcode'
import type { SceneViewHandle } from '@zene/viewer'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Api, SceneEvent, SceneVersion } from '../lib/api.ts'
import { createCapturer } from '../lib/capture.ts'
import { useDictation } from '../lib/dictation.ts'
import { apiErrorText, useLang, type ApiError, type MessageKey } from '../lib/i18n.ts'
import { recallScene, rememberScene, type SceneMemory } from '../lib/scene-memory.ts'
import { progressOf, sculptPending, toTimelineSteps, workState } from '../lib/timeline.ts'
import { progressLabels, promptLabels, shareLabels, timelineLabels } from '../lib/ui-labels.ts'
import { LangSwitch } from '../components/LangSwitch.tsx'
import { SceneModel } from './SceneModel.tsx'

/** Agent steps shown over the 3D stage on phones while the scene is built. */
const PHONE_STAGE_STEPS = 2

/** The last steps for the phone stage. Before the first event, the Planificador is shown reading the request. */
function phoneSteps(steps: TimelineStep[], t: (key: MessageKey) => string): TimelineStep[] {
  if (steps.length > 0) return steps.slice(-PHONE_STAGE_STEPS)
  return [{ id: 'planning', agent: 'Planificador', kind: 'loading', time: t('editor.phone.now'), message: t('editor.phone.planning') }]
}

const POLL_MS = 2000
/** Slower polling while Meshy makes the missing piece of a scene that is already on screen. */
const SCULPT_POLL_MS = 5000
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
  const { lang, t } = useLang()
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
  const [error, setError] = useState<ApiError | undefined>()
  const [loadError, setLoadError] = useState<ApiError | undefined>()
  const [copied, setCopied] = useState(false)
  const [qr, setQr] = useState<string | null>(null)
  const shareRef = useRef<HTMLDivElement>(null)
  const viewerRef = useRef<SceneViewHandle>(null)
  const dictation = useDictation(setDraft)

  const state = workState(events, sinceId)
  const progress = progressOf(events, sinceId)
  const sculpting = state === 'ready' && sculptPending(events)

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
      setLoadError(ev)
      return
    }
    setLoadError(undefined)
    setEvents(ev.value)
    if (ver.ok) setLatest(ver.value[0] ?? null)
  }, [api, id])

  // Poll while a version is being built; stop once it is ready or failed. A ready scene waiting for its
  // Meshy piece keeps polling, slower, until the version with the piece arrives (D-6).
  useEffect(() => {
    void refresh()
    if (state !== 'working' && !sculpting) return
    const timer = setInterval(() => void refresh(), sculpting ? SCULPT_POLL_MS : POLL_MS)
    return () => clearInterval(timer)
  }, [refresh, state, sculpting])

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
      setError(r)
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
    a.download = `${memory?.slug ?? t('editor.exportName')}.glb`
    a.click()
  }

  if (!editKey) {
    return (
      <main className="mx-auto grid max-w-xl gap-4 px-4 py-16">
        <LangSwitch className="justify-self-end" />
        <Notice tone="destructive" title={t('editor.badLink.title')}>
          {t('editor.badLink.body')}
        </Notice>
      </main>
    )
  }

  const working = state === 'working'
  const version = latest?.version ?? 1
  const steps = toTimelineSteps(events, lang)

  return (
    <EditorLayout
      header={
        <div className="flex h-12 items-center gap-3">
          <a href="/" aria-label={t('app.home')}>
            <Logo size={24} />
          </a>
          <span className="ml-auto text-sm text-muted-foreground">{working ? t('editor.working') : t('editor.version', { version })}</span>
          <LangSwitch />
        </div>
      }
      conversation={
        <div className="grid gap-4 pb-4">
          <Notice title={t('editor.keepLink.title')}>{t('editor.keepLink.body')}</Notice>
          {memory ? <Bubble text={memory.prompt} /> : null}
          {messages.map((m) => (
            <Bubble key={m.id} text={m.text} />
          ))}
          {loadError ? (
            <Notice tone="destructive" title={t('editor.loadError')}>
              {apiErrorText(lang, loadError)}
            </Notice>
          ) : null}
          <AgentTimeline steps={steps} labels={timelineLabels(t, lang)} />
          {working ? (
            <GenerationProgress
              className="hidden md:grid"
              step={progress.step}
              percent={progress.percent}
              rejection={progress.rejected ? t('editor.rejection') : undefined}
              labels={progressLabels(t)}
            />
          ) : null}
          {state === 'failed' ? (
            <Notice tone="destructive" title={t('editor.failed.title')}>
              {t('editor.failed.body')}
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
                versionNote={version > 1 ? t('editor.versionReady', { version }) : undefined}
                labels={shareLabels(t)}
              />
            </div>
          ) : null}
          {state === 'ready' && !shareUrl ? <Notice title={t('editor.readyNoLink.title')}>{t('editor.readyNoLink.body')}</Notice> : null}
          {state === 'ready' && messages.length === 0 && version === 1 ? <p className="text-sm text-muted-foreground">{t('editor.hint')}</p> : null}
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
          error={error ? apiErrorText(lang, error) : undefined}
          label={t('editor.prompt.label')}
          placeholder={working ? t('editor.prompt.waiting') : t('editor.prompt.placeholder')}
          sendLabel={t('editor.prompt.send')}
          labels={promptLabels(t)}
        />
      }
      stage={
        <div className="relative size-full">
          <SceneModel url={latest?.web_glb ?? null} className="size-full" viewerRef={viewerRef} onReady={onModelReady} />
          {working ? (
            // Phone only: the timeline sits below the fold, so the stage shows the progress and the last
            // agent steps while the scene is built (jurado-3 #7). Hidden from screen readers: the full
            // timeline below already announces each step.
            <div aria-hidden="true" className="absolute inset-x-2 bottom-2 grid gap-2 rounded-lg border bg-background/90 p-3 backdrop-blur-sm md:hidden">
              <GenerationProgress step={progress.step} percent={progress.percent} rejection={progress.rejected ? t('editor.rejection') : undefined} labels={progressLabels(t)} />
              <AgentTimeline steps={phoneSteps(steps, t)} live={false} labels={timelineLabels(t, lang)} />
            </div>
          ) : null}
        </div>
      }
      phoneActions={
        state === 'ready' && memory ? (
          <>
            <Button variant="secondary" onClick={() => window.location.assign(`/ar/${memory.slug}`)}>
              {t('editor.viewAr')}
            </Button>
            <Button onClick={() => shareRef.current?.scrollIntoView({ behavior: 'smooth' })}>{t('editor.share')}</Button>
          </>
        ) : null
      }
    />
  )
}
