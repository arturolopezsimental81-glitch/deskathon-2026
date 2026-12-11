// Landing (RF-FE-01, RF-UX-04): the presentation page of zene.pluver.com at `/`, before the creator. Its
// box does not create anything: «Crear escena» and Enter open the creator (/crear) with what was written,
// or empty. An example fills the box and does not send. The sections live in ./landing/.

import { TopBar } from '@zene/ui'
import { useCallback, useRef, useState } from 'react'
import { LangSwitch } from '../components/LangSwitch.tsx'
import { useDictation } from '../lib/dictation.ts'
import { useLang } from '../lib/i18n.ts'
import { hasWebGl } from '../lib/model-viewer.ts'
import { createPath } from '../lib/route.ts'
import { AskBox } from './landing/AskBox.tsx'
import { FinalCta, Footer } from './landing/Closing.tsx'
import { CreatorLink } from './landing/CreatorLink.tsx'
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

export interface LandingProps {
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

export function Landing({ navigate, dark, onToggleTheme, buildId }: LandingProps) {
  const { lang, t } = useLang()
  const [heroPrompt, setHeroPrompt] = useState('')
  const [endPrompt, setEndPrompt] = useState('')
  const [flash, setFlash] = useState(0)
  const [scene, setScene] = useState<SceneKey>('templo')
  const [can3d] = useState(hasWebGl)
  const [message, announce] = useAnnouncer()
  const heroBox = useRef<HTMLDivElement | null>(null)
  const heroDictation = useDictation(setHeroPrompt)
  const endDictation = useDictation(setEndPrompt)
  const typing = useExampleTyping(setHeroPrompt)

  // Hands the text to the creator, written and not sent.
  const openCreator = (text: string) => {
    if (heroDictation.dictating) heroDictation.stop()
    if (endDictation.dictating) endDictation.stop()
    navigate(createPath(text))
  }

  const changeHero = (value: string) => {
    typing.cancel()
    setHeroPrompt(value)
  }

  // A chip fills the box at once (it is already in view) and the box gets its short highlight.
  const chooseChip = (ex: Example) => {
    changeHero(t(ex.promptKey))
    setFlash((f) => f + 1)
  }

  // «Usar este ejemplo»: up to the hero box, fill it and focus it, without sending.
  const fillFromExample = (ex: Example) => {
    const wrap = heroBox.current
    const full = t(ex.promptKey)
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

  const heroAsk = (
    <div id={HERO_ASK_ID}>
      <AskBox
        ref={heroBox}
        t={t}
        value={heroPrompt}
        onChange={changeHero}
        onSubmit={(v) => openCreator(typing.complete() ?? v)}
        onDictate={heroDictation.supported ? () => (heroDictation.dictating ? heroDictation.stop() : heroDictation.start(heroPrompt)) : undefined}
        dictating={heroDictation.dictating}
        withExamples
        onExample={chooseChip}
        flashKey={flash}
        onInteract={() => typing.complete()}
      />
      <p className="mt-3 text-sm text-muted-foreground">
        {t('landing.creator.direct')}{' '}
        <CreatorLink look="text" label={t('landing.creator.directLink')} navigate={navigate} />
      </p>
    </div>
  )

  const endAsk = (
    <AskBox
      t={t}
      value={endPrompt}
      onChange={setEndPrompt}
      onSubmit={openCreator}
      onDictate={endDictation.supported ? () => (endDictation.dictating ? endDictation.stop() : endDictation.start(endPrompt)) : undefined}
      dictating={endDictation.dictating}
    />
  )

  return (
    <div className="relative overflow-x-clip">
      <TopBar
        dark={dark}
        onToggleTheme={onToggleTheme}
        actions={
          <>
            <CreatorLink look="button" label={t('landing.creator.open')} shortLabel={t('landing.creator.openShort')} navigate={navigate} />
            <LangSwitch />
          </>
        }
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
