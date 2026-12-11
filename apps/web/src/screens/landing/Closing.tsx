// The close (the same box again, under a display question) and the footer: Kenney CC0, the repo, the team
// and the build id that `pnpm verificar-deploy` compares.

import type { ReactNode } from 'react'
import type { Translate } from '../../lib/i18n.ts'
import { Reveal } from './motion.tsx'
import { REPO_URL } from './scenes.ts'
import { WRAP } from './Section.tsx'

export function FinalCta({ t, ask }: { t: Translate; ask: ReactNode }) {
  return (
    <section aria-labelledby="landing-end" className="stage py-16 text-center sm:py-22 lg:py-28">
      <div className={WRAP}>
        <Reveal>
          <h2 id="landing-end" className="mx-auto max-w-[15ch] font-display text-[clamp(40px,6.67vw,96px)] leading-[0.96] font-medium tracking-[-0.05em] text-balance lowercase">
            {t('landing.end.title')}
          </h2>
        </Reveal>
        <Reveal index={1} className="mx-auto mt-8 max-w-[640px] text-left sm:mt-12">
          {ask}
        </Reveal>
      </div>
    </section>
  )
}

export function Footer({ t, buildId }: { t: Translate; buildId: string }) {
  return (
    <footer className="border-t bg-background py-8">
      <div className={`${WRAP} flex flex-col items-start gap-x-6 gap-y-2 text-sm text-muted-foreground sm:flex-row sm:flex-wrap sm:items-center sm:justify-between`}>
        <ul className="flex flex-wrap items-center gap-x-6">
          <li>{t('landing.foot.kenney')}</li>
          <li>
            <a href={REPO_URL} className="inline-flex min-h-11 items-center font-medium text-primary underline-offset-4 hover:underline">
              {t('landing.foot.repo')}
            </a>
          </li>
        </ul>
        <p>Claudepeteros Inc. · Deskathon 2026</p>
        <p className="basis-full text-xs">{t('app.build', { id: buildId })}</p>
      </div>
    </footer>
  )
}
