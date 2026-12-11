// Public view /s/:slug (RF-FE-03): the walkthrough only. No chat, no timeline, no edit button.
// Minimal version for the first deploy; the full screen with QR and AR is task V-3.

import { Button, Notice } from '@zene/ui'
import { useEffect, useState } from 'react'
import { LangSwitch } from '../components/LangSwitch.tsx'
import type { Api, PublicScene as Scene } from '../lib/api.ts'
import { apiErrorText, useLang, type ApiError } from '../lib/i18n.ts'
import { SceneModel } from './SceneModel.tsx'

const HINT_MS = 6000

export function PublicScene({ api, slug }: { api: Api; slug: string }) {
  const { lang, t } = useLang()
  const [scene, setScene] = useState<Scene | null>(null)
  const [error, setError] = useState<ApiError | undefined>()
  const [hint, setHint] = useState(true)

  useEffect(() => {
    let cancelled = false
    void api.getScene(slug).then((r) => {
      if (cancelled) return
      if (r.ok) setScene(r.value)
      else setError(r)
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
        <LangSwitch className="justify-self-end" />
        <Notice tone="destructive" title={t('scene.notFound')}>
          {apiErrorText(lang, error)}
        </Notice>
      </main>
    )
  }

  const notReady = scene && scene.status !== 'ready'
  const touch = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches

  return (
    <main className="grid h-dvh grid-rows-[auto_1fr] gap-3 p-3 md:p-6">
      <div className="flex items-center gap-3">
        <h1 className="font-display text-2xl font-medium tracking-tight">{scene?.title ?? t('scene.untitled')}</h1>
        <div className="ml-auto flex items-center gap-2">
          {scene?.status === 'ready' && scene.ar_glb ? (
            <Button variant="secondary" onClick={() => window.location.assign(`/ar/${slug}`)}>
              {t('scene.viewAr')}
            </Button>
          ) : null}
          <LangSwitch />
        </div>
      </div>
      {notReady ? (
        <Notice title={t('scene.creating.title')}>{t('scene.creating.body')}</Notice>
      ) : (
        <SceneModel
          url={scene?.web_glb ?? null}
          mode="walk"
          className="size-full"
          overlay={
            hint ? (
              <p className="absolute inset-x-0 bottom-4 mx-auto w-fit rounded-md bg-background/85 px-3 py-2 text-sm">
                {touch ? t('scene.hint.touch') : t('scene.hint.keys')}
              </p>
            ) : null
          }
        />
      )}
    </main>
  )
}
