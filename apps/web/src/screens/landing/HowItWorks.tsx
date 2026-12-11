// «Cómo funciona»: three steps, each with a small, still piece of the real product above it: the request
// box, the four agents (AgentTimeline) and the share outputs. On tablets each step is a row.

import { AgentTimeline, Badge, type TimelineStep } from '@zene/ui'
import { ArrowUp, Box, Download, Link, QrCode, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import type { Lang, Translate } from '../../lib/i18n.ts'
import { timelineLabels } from '../../lib/ui-labels.ts'
import { Reveal } from './motion.tsx'
import { QrImage } from './QrImage.tsx'
import { SHARE_URL } from './scenes.ts'
import { H3, LEAD, Section, SectionHead } from './Section.tsx'

const PIECE = 'grid h-auto min-h-60 place-items-center overflow-hidden rounded-lg border bg-card p-4 md:h-74 [&>*]:w-full'

function PromptPiece({ t }: { t: Translate }) {
  return (
    <div aria-hidden="true" className="grid gap-1 rounded-xl border border-input-strong bg-card px-4 pt-3 pb-2">
      <span className="text-sm font-medium">{t('landing.prompt.label')}</span>
      <p className="pt-1 pb-2 text-base text-pretty">{t('landing.how.piece.prompt')}</p>
      <div className="flex items-center gap-2">
        <span className="text-xs text-muted-foreground">
          <kbd className="rounded-sm border px-1 font-sans">Enter</kbd> {t('landing.how.piece.enter')}
        </span>
        <span className="ml-auto inline-flex size-9 items-center justify-center rounded-md bg-secondary text-muted-foreground">
          <ArrowUp className="size-4" />
        </span>
      </div>
    </div>
  )
}

function AgentsPiece({ t, lang }: { t: Translate; lang: Lang }) {
  const steps: TimelineStep[] = [
    { id: 'p', agent: 'Planificador', time: '', message: t('landing.how.agents.planner'), kind: 'normal' },
    { id: 'b', agent: 'Buscador', time: '', message: t('landing.how.agents.finder'), kind: 'normal' },
    { id: 'c', agent: 'Constructor', time: '', message: t('landing.how.agents.builder'), kind: 'normal' },
    { id: 'r', agent: 'Revisor', time: '', message: t('landing.how.agents.reviewer'), kind: 'normal' },
  ]
  return <AgentTimeline steps={steps} live={false} labels={{ ...timelineLabels(t, lang), list: t('landing.how.agents.label') }} className="gap-1 [&_li]:py-1" />
}

function OutPiece({ t }: { t: Translate }) {
  const tags: [LucideIcon, string][] = [
    [Link, t('landing.how.out.link')],
    [QrCode, t('landing.how.out.qr')],
    [Box, t('landing.how.out.ar')],
    [Download, '.glb'],
  ]
  return (
    <div className="grid gap-4">
      <div className="flex items-center gap-4">
        <QrImage url={SHARE_URL} label={t('share.qr', { url: SHARE_URL })} size={96} />
        <div className="grid min-w-0 gap-1">
          <p className="text-sm font-medium">{t('share.scan')}</p>
          <p className="text-sm break-all text-muted-foreground">{SHARE_URL.replace('https://', '')}</p>
        </div>
      </div>
      <ul aria-label={t('landing.how.out.label')} className="flex flex-wrap gap-2">
        {tags.map(([Icon, label]) => (
          <li key={label}>
            <Badge className="h-7 gap-1.5 px-2">
              <Icon className="size-3.5 text-primary" aria-hidden="true" />
              {label}
            </Badge>
          </li>
        ))}
      </ul>
    </div>
  )
}

export function HowItWorks({ t, lang }: { t: Translate; lang: Lang }) {
  const steps: { n: 1 | 2 | 3; piece: ReactNode }[] = [
    { n: 1, piece: <PromptPiece t={t} /> },
    { n: 2, piece: <AgentsPiece t={t} lang={lang} /> },
    { n: 3, piece: <OutPiece t={t} /> },
  ]
  return (
    <Section id="landing-how" surface="background">
      <SectionHead id="landing-how" title={t('landing.how.title')} lead={t('landing.how.lead')} />
      <ol className="grid max-w-[560px] gap-14 sm:max-w-none sm:gap-12 lg:grid-cols-3 lg:gap-8">
        {steps.map(({ n, piece }, i) => (
          <Reveal
            as="li"
            key={n}
            index={i}
            className="grid content-start gap-3 sm:max-lg:grid-cols-2 sm:max-lg:grid-rows-[1fr_auto_auto_auto_1fr] sm:max-lg:gap-x-8"
          >
            <div className={`${PIECE} mb-3 sm:max-lg:col-start-1 sm:max-lg:row-span-5 sm:max-lg:mb-0`}>{piece}</div>
            <p className="text-sm font-medium text-muted-foreground tabular-nums sm:max-lg:col-start-2 sm:max-lg:row-start-2">{t('landing.how.step', { n })}</p>
            <h3 className={`${H3} sm:max-lg:col-start-2 sm:max-lg:row-start-3`}>{t(`landing.how.${n}.title`)}</h3>
            <p className={`${LEAD} sm:max-lg:col-start-2 sm:max-lg:row-start-4`}>{t(`landing.how.${n}.body`)}</p>
          </Reveal>
        ))}
      </ol>
    </Section>
  )
}
