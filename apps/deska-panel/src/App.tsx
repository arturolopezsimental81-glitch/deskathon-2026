// The visible panel: the latest scene in 3D, its share link and QR. Agents fill it through actions.

import { useEffect, useState } from 'react'
import QRCode from 'qrcode'
import type { HostAdapter } from '@zene/host'
import { SceneView, type ViewMode } from '@zene/viewer'
import { bundledSource, footprints, PANEL_OVERVIEW_DISTANCE } from './assets.ts'
import type { Labels } from './labels.ts'
import type { Panel, SavedScene } from './scenes.ts'

export interface AppProps {
  host: HostAdapter
  panel: Panel
  labels: Labels
  /** Subscribes to scenes saved by agent actions. Returns the unsubscribe function. */
  subscribe(fn: (scene: SavedScene) => void): () => void
}

const reduceMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

export default function App({ host, panel, labels, subscribe }: AppProps) {
  const [scene, setScene] = useState<SavedScene | null | undefined>(undefined)
  const [mode, setMode] = useState<ViewMode>('overview')
  const [qr, setQr] = useState<string | null>(null)
  const [missing, setMissing] = useState(0)
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'failed'>('idle')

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
        <h1>{labels.emptyTitle}</h1>
        <p>{labels.emptyBody}</p>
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
        <button type="button" onClick={() => setMode(mode === 'overview' ? 'walk' : 'overview')}>
          {mode === 'overview' ? labels.walk : labels.overview}
        </button>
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
          onReady={({ missing: m }) => setMissing(m.length)}
        />
      </div>
      {missing > 0 && <p className="note">{labels.placeholders(missing)}</p>}
      <section className="share">
        {qr && <div className="qr" aria-hidden="true" dangerouslySetInnerHTML={{ __html: qr }} />}
        <div>
          <p className="url">{scene.share_url}</p>
          <button type="button" onClick={() => void copy()}>
            {copyState === 'copied' ? labels.copied : copyState === 'failed' ? labels.copyFailed : labels.copy}
          </button>
          <p className="note">{labels.qrHint}</p>
        </div>
      </section>
    </main>
  )
}
