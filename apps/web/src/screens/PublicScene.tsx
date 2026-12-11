// Public view /s/:slug (RF-FE-03): the walkthrough only. No chat, no timeline, no edit button.
// Minimal version for the first deploy; the full screen with QR and AR is task V-3.

import { Button, Notice } from '@zene/ui'
import { useEffect, useState } from 'react'
import type { Api, PublicScene as Scene } from '../lib/api.ts'
import { SceneModel } from './SceneModel.tsx'

const HINT_MS = 6000

export function PublicScene({ api, slug }: { api: Api; slug: string }) {
  const [scene, setScene] = useState<Scene | null>(null)
  const [error, setError] = useState<string | undefined>()
  const [hint, setHint] = useState(true)

  useEffect(() => {
    let cancelled = false
    void api.getScene(slug).then((r) => {
      if (cancelled) return
      if (r.ok) setScene(r.value)
      else setError(r.message)
    })
    const timer = setTimeout(() => setHint(false), HINT_MS)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [api, slug])

  if (error) {
    return (
      <main className="mx-auto grid max-w-xl gap-4 px-4 py-16">
        <Notice tone="destructive" title="No encontramos esta escena">
          {error}
        </Notice>
      </main>
    )
  }

  const notReady = scene && scene.status !== 'ready'
  const touch = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches

  return (
    <main className="grid h-dvh grid-rows-[auto_1fr] gap-3 p-3 md:p-6">
      <div className="flex items-center gap-3">
        <h1 className="font-display text-2xl font-medium tracking-tight">{scene?.title ?? 'Escena'}</h1>
        {scene?.status === 'ready' && scene.ar_glb ? (
          <Button variant="secondary" className="ml-auto" onClick={() => window.location.assign(`/ar/${slug}`)}>
            Ver en AR
          </Button>
        ) : null}
      </div>
      {notReady ? (
        <Notice title="Se está creando">Vuelve en un minuto.</Notice>
      ) : (
        <SceneModel
          url={scene?.web_glb ?? null}
          mode="walk"
          className="size-full"
          overlay={
            hint ? (
              <p className="absolute inset-x-0 bottom-4 mx-auto w-fit rounded-md bg-background/85 px-3 py-2 text-sm">
                {touch ? 'Arrastra para mirar, toca para avanzar' : 'WASD o flechas para caminar, arrastra para mirar'}
              </p>
            ) : null
          }
        />
      )}
    </main>
  )
}
