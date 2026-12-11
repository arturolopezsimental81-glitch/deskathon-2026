// Home (RF-FE-01, RF-UX-04): the public landing of zene.pluver.com. One goal, «Crear escena», the only
// primary action, in the hero and again at the close. An example fills the box and does not send. The
// sections live in ./landing/; this file keeps the request logic: create the scene, go to the editor,
// dictation, API errors and the language.

import { TopBar } from '@zene/ui'
import { useCallback, useRef, useState } from 'react'
import { LangSwitch } from '../components/LangSwitch.tsx'
import type { Api } from '../lib/api.ts'
import { useDictation } from '../lib/dictation.ts'
import { apiErrorText, useLang, type ApiError } from '../lib/i18n.ts'
import { hasWebGl } from '../lib/model-viewer.ts'
import { rememberScene } from '../lib/scene-memory.ts'
import { AskBox } from './landing/AskBox.tsx'
import { FinalCta, Footer } from './landing/Closing.tsx'
import { DeskaBand, SHOW_DESKA_BAND } from './landing/DeskaBand.tsx'
import { Examples, HERO_ASK_ID } from './landing/Examples.tsx'
import type { Example } from './landing/examples.ts'
import { Hero } from './landing/Hero.tsx'
import { HERO_VIEWER_ID, HeroViewer } from './landing/HeroViewer.tsx'
import { HowItWorks } from './landing/HowItWorks.tsx'
import { prefersReducedMotion } from './landing/motion.tsx'
import type { SceneKey } from './landing/scenes.ts'
import { Share } from './landing/Share.tsx'
import { TableAr } from './landing/TableAr.tsx'
import { Trust } from './landing/Trust.tsx'
import { useExampleTyping } from './landing/useExampleTyping.ts'

type BoxId = 'hero' | 'end'

export interface HomeProps {
  api: Api
  navigate: (path: string) => void
  dark: boolean
  onToggleTheme: () => void
  buildId: string
}

/** One polite live region for the whole page; the same message twice is still read twice. */
function useAnnouncer() {
  const [message, setMessage] = useState({ text: '', n: 0 })
  const announce = useCallback((text: string) => setMessage((m) => ({ text, n: m.n + 1 })), [])
  return [message.text + (message.n % 2 ? '​' : ''), announce] as const
}

export function Home({ api, navigate, dark, onToggleTheme, buildId }: HomeProps) {
  const { lang, t } = useLang()
  const [heroPrompt, setHeroPrompt] = useState('')
  const [endPrompt, setEndPrompt] = useState('')
  const [sending, setSending] = useState<BoxId | null>(null)
  const [error, setError] = useState<{ box: BoxId; error: ApiError } | undefined>()
  const [flash, setFlash] = useState(0)
  const [scene, setScene] = useState<SceneKey>('templo')
  const [can3d] = useState(hasWebGl)
  const [message, announce] = useAnnouncer()
  const heroBox = useRef<HTMLDivElement | null>(null)
  const heroDictation = useDictation(setHeroPrompt)
  const endDictation = useDictation(setEndPrompt)
  const typing = useExampleTyping(setHeroPrompt)

  const submit = async (text: string, box: BoxId) => {
    if (heroDictation.dictating) heroDictation.stop()
    if (endDictation.dictating) endDictation.stop()
    setSending(box)
    setError(undefined)
    const r = await api.createScene(text)
    setSending(null)
    if (!r.ok) {
      setError({ box, error: r })
      return
    }
    rememberScene(r.value.id, { slug: r.value.slug, prompt: text })
    const edit = new URL(r.value.edit_url)
    navigate(`${edit.pathname}${edit.search}`)
  }

  const changeBox = (box: BoxId, set: (v: string) => void) => (value: string) => {
    if (box === 'hero') typing.cancel()
    set(value)
    if (error?.box === box) setError(undefined)
  }

  // A chip fills the box at once (it is already in view) and the box gets its short highlight.
  const chooseChip = (ex: Example) => {
    changeBox('hero', setHeroPrompt)(t(ex.promptKey))
    setFlash((f) => f + 1)
  }

  // «Usar este ejemplo»: up to the hero box, fill it and focus it, without sending.
  const fillFromExample = (ex: Example) => {
    if (sending) return
    const wrap = heroBox.current
    const full = t(ex.promptKey)
    if (error?.box === 'hero') setError(undefined)
    wrap?.querySelector('textarea')?.focus({ preventScroll: true })
    const rect = wrap?.getBoundingClientRect()
    const inView = rect ? rect.top >= 0 && rect.bottom <= window.innerHeight : true
    const reduce = prefersReducedMotion()
    wrap?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' })
    if (reduce) {
      typing.cancel()
      setHeroPrompt(full)
    } else {
      typing.start(full, !inView, () => setFlash((f) => f + 1))
    }
    announce(t('landing.ex.say.used'))
  }

  const showScene = (key: SceneKey) => {
    document.getElementById(HERO_VIEWER_ID)?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'center' })
    if (key === scene) announce(t('landing.viewer.say.already', { name: t(`landing.scene.${key}.name`) }))
    else setScene(key)
  }

  const errorText = (box: BoxId) => (error?.box === box ? apiErrorText(lang, error.error) : undefined)

  const heroAsk = (
    <div id={HERO_ASK_ID}>
      <AskBox
        ref={heroBox}
        t={t}
        value={heroPrompt}
        onChange={changeBox('hero', setHeroPrompt)}
        onSubmit={(v) => void submit(typing.complete() ?? v, 'hero')}
        sending={sending !== null}
        error={errorText('hero')}
        onDictate={heroDictation.supported ? () => (heroDictation.dictating ? heroDictation.stop() : heroDictation.start(heroPrompt)) : undefined}
        dictating={heroDictation.dictating}
        withExamples
        onExample={chooseChip}
        flashKey={flash}
        onInteract={() => typing.complete()}
      />
    </div>
  )

  const endAsk = (
    <AskBox
      t={t}
      value={endPrompt}
      onChange={changeBox('end', setEndPrompt)}
      onSubmit={(v) => void submit(v, 'end')}
      sending={sending !== null}
      error={errorText('end')}
      onDictate={endDictation.supported ? () => (endDictation.dictating ? endDictation.stop() : endDictation.start(endPrompt)) : undefined}
      dictating={endDictation.dictating}
    />
  )

  return (
    <div className="relative overflow-x-clip">
      <TopBar
        dark={dark}
        onToggleTheme={onToggleTheme}
        actions={<LangSwitch />}
        labels={{ theme: t('theme.dark') }}
        className="absolute inset-x-0 top-0 z-20 mx-auto h-18 max-w-[1280px] sm:h-22 sm:px-6 lg:px-12"
      />
      <main>
        <Hero t={t} ask={heroAsk} viewer={<HeroViewer t={t} scene={scene} onSceneChange={setScene} announce={announce} />} />
        <HowItWorks t={t} lang={lang} />
        <Examples t={t} scene={scene} can3d={can3d} onUse={fillFromExample} onView3d={showScene} />
        <Trust t={t} lang={lang} />
        <TableAr t={t} announce={announce} />
        <Share t={t} navigate={navigate} />
        {SHOW_DESKA_BAND ? <DeskaBand t={t} /> : null}
        <FinalCta t={t} ask={endAsk} />
      </main>
      <Footer t={t} buildId={buildId} />
      <p role="status" aria-live="polite" className="sr-only-zene">
        {message}
      </p>
    </div>
  )
}
