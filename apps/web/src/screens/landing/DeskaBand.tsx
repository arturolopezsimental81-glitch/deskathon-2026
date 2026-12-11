// «También vive en Deska»: a quiet band, no button. Hidden until the zene-scenes panel is confirmed working
// inside Deska: the landing does not claim what the product does not do today.

import { MessageSquare, Share2, ShieldCheck, type LucideIcon } from 'lucide-react'
import type { Translate } from '../../lib/i18n.ts'
import { Reveal } from './motion.tsx'
import { Section, SectionHead } from './Section.tsx'

/** Turn on when Arturo confirms the zene-scenes panel works inside Deska. */
export const SHOW_DESKA_BAND = false

export function DeskaBand({ t }: { t: Translate }) {
  const items: [LucideIcon, string][] = [
    [MessageSquare, t('landing.deska.ask')],
    [ShieldCheck, t('landing.deska.review')],
    [Share2, t('landing.deska.share')],
  ]
  return (
    <Section id="landing-deska" surface="card">
      <div className="grid items-center gap-12 lg:grid-cols-[minmax(0,6fr)_minmax(0,5fr)] lg:gap-16">
        <SectionHead id="landing-deska" title={t('landing.deska.title')} lead={t('landing.deska.lead')} className="mb-0 sm:mb-0" />
        <ul aria-label={t('landing.deska.list')} className="grid gap-4">
          {items.map(([Icon, label], i) => (
            <Reveal as="li" key={label} index={i} className="grid grid-cols-[40px_1fr] items-center gap-4 text-base sm:text-lg">
              <span className="flex size-10 items-center justify-center rounded-md bg-secondary text-primary">
                <Icon className="size-5" aria-hidden="true" />
              </span>
              {label}
            </Reveal>
          ))}
        </ul>
      </div>
    </Section>
  )
}
