// The visible panel: the latest scene in 3D, its share link and QR. Agents fill it through actions.

import { useEffect, useState } from 'react'
import QRCode from 'qrcode'
import type { HostAdapter } from '@zene/host'
import { SceneView, type ViewMode } from '@zene/viewer'
import { bundledSource, footprints, PANEL_OVERVIEW_DISTANCE } from './assets.ts'
import { LANG_KEY, labelsFor, type Lang } from './labels.ts'
import type { Panel, SavedScene } from './scenes.ts'

export interface AppProps {
  host: HostAdapter
  panel: Panel
  /** Language at start: the saved choice, or Deska's locale. */
  initialLang: Lang
  /** Subscribes to scenes saved by agent actions. Returns the unsubscribe function. */
  subscribe(fn: (scene: SavedScene) => void): () => void
  /** Permissions the person turned off (Deska's init.declined). The panel says what each one costs. */
  declined: readonly string[]
}

const reduceMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

export default function App({ host, panel, initialLang, subscribe, declined }: AppProps) {
  const [lang, setLang] = useState<Lang>(initialLang)
  const labels = labelsFor(lang)
  useEffect(() => {
    document.documentElement.lang = lang
  }, [lang])
  function switchLang() {
    const next: Lang = lang === 'es' ? 'en' : 'es'
    setLang(next)
    void host.storage.set(LANG_KEY, next).catch(() => undefined)
  }
  const langButton = (
    <button type="button" className="lang" aria-label={labels.switchLabel} onClick={switchLang}>
      {labels.switchTo}
    </button>
  )

  const [scene, setScene] = useState<SavedScene | null | undefined>(undefined)
  const [mode, setMode] = useState<ViewMode>('overview')
  const [qr, setQr] = useState<string | null>(null)
  const [missing, setMissing] = useState(0)
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'failed'>('idle')
  // Rest while nobody sees the panel: no frames, no auto orbit (Deska's publishing checklist).
  const [active, setActive] = useState(true)
  useEffect(() => host.onActive(setActive), [host])
  const agentOff = declined.includes('agent')
  const clipboardOff = declined.includes('clipboard-write')

  useEffect(() => {
    void panel.load().then(setScene)
    return subscribe((saved) => {
      setScene(saved)
      setMode('overview')
    })
  }, [panel, subscribe])

  const shareUrl = scene?.share_url
  useEffect(() => {
    setQr(null)
    setCopyState('idle')
    if (!shareUrl) return
    QRCode.toString(shareUrl, { type: 'svg', margin: 1, color: { dark: '#000000', light: '#ffffff' } }).then(setQr, () => setQr(null))
  }, [shareUrl])

  if (scene === undefined) return <p className="note">{labels.loading}</p>

  if (scene === null) {
    return (
      <main className="empty">
        <header>
          <h1>{labels.emptyTitle}</h1>
          {langButton}
        </header>
        <p>{agentOff ? labels.agentOff : labels.emptyBody}</p>
      </main>
    )
  }

  async function copy() {
    if (!shareUrl) return
    setCopyState((await host.copyText(shareUrl)) ? 'copied' : 'failed')
  }

  return (
    <main className="scene">
      <header>
        <h1>{scene.doc.title}</h1>
        <div className="actions">
          <button type="button" onClick={() => setMode(mode === 'overview' ? 'walk' : 'overview')}>
            {mode === 'overview' ? labels.walk : labels.overview}
          </button>
          {langButton}
        </div>
      </header>
      <div className="stage">
        <SceneView
          key={`${scene.id}@${scene.doc.version}`}
          doc={scene.doc}
          footprints={footprints}
          source={bundledSource}
          mode={mode}
          reduceMotion={reduceMotion}
          overviewDistance={PANEL_OVERVIEW_DISTANCE}
          paused={!active}
          onReady={({ missing: m }) => setMissing(m.length)}
        />
      </div>
      {missing > 0 && <p className="note">{labels.placeholders(missing)}</p>}
      <section className="share">
        {qr && <div className="qr" aria-hidden="true" dangerouslySetInnerHTML={{ __html: qr }} />}
        <div>
          <p className="url">{scene.share_url}</p>
          {clipboardOff ? (
            <p className="note">{labels.clipboardOff}</p>
          ) : (
            <button type="button" className="primary" onClick={() => void copy()}>
              {copyState === 'copied' ? labels.copied : copyState === 'failed' ? labels.copyFailed : labels.copy}
            </button>
          )}
          <p className="note">{labels.qrHint}</p>
          {agentOff && <p className="note">{labels.agentOff}</p>}
          <p className="note credits">{labels.credits}</p>
        </div>
      </section>
    </main>
  )
}
