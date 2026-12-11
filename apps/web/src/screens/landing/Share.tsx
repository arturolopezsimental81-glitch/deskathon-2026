// «Compártelo con tu grupo»: the real ShareCard with the temple's public link and QR («Copiar enlace»
// goes secondary: «Crear escena» is the page's one primary), next to a phone showing that link. The
// phone shows the scene's capture, not a third viewer (two viewers at most per page).

import { ShareCard } from '@zene/ui'
import { Hand, Link } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { Translate } from '../../lib/i18n.ts'
import { shareLabels } from '../../lib/ui-labels.ts'
import { Reveal } from './motion.tsx'
import { QrSvg, useQrSvg } from './QrImage.tsx'
import { AR_URL, SCENES, SHARE_URL } from './scenes.ts'
import { Section, SectionHead } from './Section.tsx'

const COPIED_MS = 2000

export function Share({ t, navigate }: { t: Translate; navigate: (path: string) => void }) {
  const qr = useQrSvg(SHARE_URL)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!copied) return
    const timer = window.setTimeout(() => setCopied(false), COPIED_MS)
    return () => window.clearTimeout(timer)
  }, [copied])

  const copy = () => {
    void navigator.clipboard?.writeText(SHARE_URL).then(
      () => setCopied(true),
      () => setCopied(false),
    )
  }

  return (
    <Section id="landing-share" surface="background">
      <SectionHead id="landing-share" title={t('landing.share.title')} lead={t('landing.share.lead')} />
      <div className="flex flex-wrap items-center justify-center gap-12 lg:gap-16">
        <Reveal className="w-full max-w-[520px]">
          <ShareCard
            url={SHARE_URL}
            onCopy={copy}
            copied={copied}
            qr={<QrSvg svg={qr} size={96} />}
            onWalk={() => navigate(new URL(SHARE_URL).pathname)}
            onViewAr={() => navigate(new URL(AR_URL).pathname)}
            labels={shareLabels(t)}
            copyVariant="secondary"
            headingLevel="h3"
            className="p-4 sm:p-6 max-sm:[&_input]:basis-full max-sm:[&_button]:w-full"
          />
        </Reveal>
        <Reveal index={1} className="grid w-[340px] max-w-full gap-3 rounded-xl border bg-background px-3 py-4">
          <figure aria-label={t('landing.share.phone')} className="contents">
            <p className="flex h-8 items-center justify-center gap-1.5 rounded-md bg-secondary text-xs font-medium text-muted-foreground tabular-nums">
              <Link className="size-3.5" aria-hidden="true" />
              {SHARE_URL.replace('https://', '')}
            </p>
            <div className="grid gap-0.5 px-1">
              <p className="text-xl font-semibold">{t('landing.scene.templo.name')}</p>
              <p className="text-xs font-medium text-muted-foreground tabular-nums">{t('landing.share.meta')}</p>
            </div>
            <div className="stage grid aspect-[4/5] place-items-center overflow-hidden rounded-lg border">
              <img src={SCENES.templo.poster} alt={t('landing.scene.templo.alt')} width={960} height={640} loading="lazy" className="w-[130%] max-w-none" />
            </div>
            <figcaption className="flex items-center justify-center gap-2 text-center text-sm text-muted-foreground">
              <Hand className="size-4" aria-hidden="true" />
              {t('landing.share.hint')}
            </figcaption>
          </figure>
        </Reveal>
      </div>
    </Section>
  )
}
