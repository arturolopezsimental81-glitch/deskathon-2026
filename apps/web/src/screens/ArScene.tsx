// AR /ar/:slug (RF-FE-03, RF-VIS-02, RNF-VIS-01, RNF-UX-02). model-viewer with the AR .glb (no floor,
// table scale). On a phone: «Poner en mi mesa». Without AR: the model can still be turned. On a desktop:
// a QR to open this same page on the phone. Loaded on demand so the home does not carry model-viewer.

import '@google/model-viewer'
import { Button, Logo, Notice } from '@zene/ui'
import QRCode from 'qrcode'
import { useEffect, useRef, useState } from 'react'
import type { Api, PublicScene } from '../lib/api.ts'

interface ModelViewerElement extends HTMLElement {
  canActivateAR: boolean
  activateAR(): Promise<void>
}

declare module 'react' {
  namespace JSX {
    interface IntrinsicElements {
      'model-viewer': React.DetailedHTMLProps<React.HTMLAttributes<HTMLElement>, HTMLElement> & {
        src?: string
        alt?: string
        ar?: boolean
        'ar-modes'?: string
        'ar-placement'?: string
        'camera-controls'?: boolean
        'shadow-intensity'?: string
        'touch-action'?: string
      }
    }
  }
}

type ArState = 'checking' | 'ready' | 'unsupported' | 'opening' | 'failed'

const isPhone = () => typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches

export default function ArScene({ api, slug }: { api: Api; slug: string }) {
  const [scene, setScene] = useState<PublicScene | null>(null)
  const [error, setError] = useState<string | undefined>()
  const [ar, setAr] = useState<ArState>('checking')
  const [qr, setQr] = useState<string | null>(null)
  const viewer = useRef<ModelViewerElement | null>(null)
  const phone = isPhone()

  useEffect(() => {
    let cancelled = false
    void api.getScene(slug).then((r) => {
      if (cancelled) return
      if (r.ok) setScene(r.value)
      else setError(r.message)
    })
    return () => {
      cancelled = true
    }
  }, [api, slug])

  useEffect(() => {
    if (phone) return
    QRCode.toString(window.location.href, { type: 'svg', margin: 1, color: { dark: '#000000', light: '#ffffff' } }).then(setQr, () => setQr(null))
  }, [phone])

  useEffect(() => {
    const el = viewer.current
    if (!el) return
    const onLoad = () => setAr(el.canActivateAR ? 'ready' : 'unsupported')
    const onError = () => setAr('failed')
    const onStatus = (e: Event) => {
      const status = (e as CustomEvent<{ status: string }>).detail.status
      if (status === 'failed') setAr('unsupported')
      if (status === 'not-presenting') setAr(el.canActivateAR ? 'ready' : 'unsupported')
    }
    el.addEventListener('load', onLoad)
    el.addEventListener('error', onError)
    el.addEventListener('ar-status', onStatus)
    return () => {
      el.removeEventListener('load', onLoad)
      el.removeEventListener('error', onError)
      el.removeEventListener('ar-status', onStatus)
    }
  }, [scene])

  const place = async () => {
    const el = viewer.current
    if (!el) return
    setAr('opening')
    try {
      await el.activateAR()
    } catch {
      setAr('unsupported')
    }
  }

  if (error) {
    return (
      <main className="mx-auto grid max-w-xl gap-4 px-4 py-16">
        <Notice tone="destructive" title="No encontramos esta escena">
          {error}
        </Notice>
      </main>
    )
  }

  const notReady = scene !== null && (scene.status !== 'ready' || !scene.ar_glb)
  const title = scene?.title ?? 'Escena'

  return (
    <main className="mx-auto grid min-h-dvh w-full max-w-5xl grid-rows-[auto_auto_1fr_auto] gap-4 p-4 md:p-8">
      <header className="flex items-center gap-3">
        <a href="/" aria-label="Ir al inicio">
          <Logo size={24} />
        </a>
      </header>
      <h1 className="font-display text-2xl font-medium tracking-tight md:text-h1">{title}</h1>

      {notReady ? (
        <Notice title="Se está creando">Vuelve en un minuto.</Notice>
      ) : (
        <div className={phone ? 'grid' : 'grid gap-6 md:grid-cols-[1fr_280px] md:items-start'}>
          <div className="stage relative aspect-[4/5] overflow-hidden rounded-lg border md:aspect-[4/3]">
            {scene?.ar_glb ? (
              <model-viewer
                ref={(el) => {
                  viewer.current = el as ModelViewerElement | null
                }}
                src={scene.ar_glb}
                alt={`Escena en 3D: ${title}`}
                ar
                ar-modes="webxr scene-viewer quick-look"
                ar-placement="floor"
                camera-controls
                touch-action="pan-y"
                shadow-intensity="1"
                style={{ width: '100%', height: '100%', background: 'transparent' }}
              >
                {/* Replaces model-viewer's own AR button: «Poner en mi mesa» below is the only one. */}
                <span slot="ar-button" hidden />
              </model-viewer>
            ) : null}
          </div>
          {!phone ? (
            <aside className="grid gap-3 rounded-lg border bg-card p-5">
              <h2 className="text-h2">Ábrela en tu celular</h2>
              <p className="text-sm text-muted-foreground">Escanea el código y toca «Poner en mi mesa» para verla con realidad aumentada.</p>
              {qr ? (
                <div className="w-fit rounded-md border bg-white p-2" role="img" aria-label="Código QR de esta página">
                  <span className="block size-44 [&>svg]:size-full" dangerouslySetInnerHTML={{ __html: qr }} />
                </div>
              ) : null}
            </aside>
          ) : null}
        </div>
      )}

      {phone && !notReady ? (
        <div className="sticky bottom-0 grid gap-2 bg-background pb-2">
          {ar === 'unsupported' || ar === 'failed' ? (
            <Notice title="Este celular no tiene realidad aumentada">Puedes girar la escena con el dedo.</Notice>
          ) : null}
          <Button size="lg" className="w-full" onClick={() => void place()} disabled={ar !== 'ready'} loading={ar === 'checking' || ar === 'opening'}>
            {ar === 'opening' ? 'Abriendo la cámara…' : 'Poner en mi mesa'}
          </Button>
        </div>
      ) : null}
    </main>
  )
}
