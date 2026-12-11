// Layout shared by the landing sections: the 1280 px container, the alternating surfaces and the section
// heading (36/40 Bricolage with the system's square mark, 30/36 on phones).

import { cn } from '@zene/ui'
import type { ReactNode } from 'react'
import { Reveal } from './motion.tsx'

export const WRAP = 'mx-auto w-full max-w-[1280px] px-4 sm:px-6 lg:px-12'

export type Surface = 'background' | 'card' | 'stage'

const SURFACE: Record<Surface, string> = {
  background: 'bg-background',
  card: 'border-y bg-card',
  stage: 'stage',
}

export function Section({ id, surface, className, children }: { id: string; surface: Surface; className?: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className={cn('py-16 sm:py-22 lg:py-28', SURFACE[surface], className)}>
      <div className={WRAP}>{children}</div>
    </section>
  )
}

export function SectionHead({ id, title, lead, className }: { id: string; title: string; lead: ReactNode; className?: string }) {
  return (
    <Reveal as="header" className={cn('mb-10 grid max-w-[680px] gap-4 sm:mb-14', className)}>
      <h2 id={id} className="section-mark font-display text-[30px] leading-9 font-semibold tracking-[-0.035em] text-balance sm:text-4xl sm:leading-10">
        {title}
      </h2>
      <p className="text-base text-pretty text-muted-foreground sm:text-lg">{lead}</p>
    </Reveal>
  )
}

/** 20/28 piece title in Inter: Bricolage stays for 24 px and up. */
export const H3 = 'font-sans text-xl font-semibold text-balance'
export const LEAD = 'text-base text-pretty text-muted-foreground sm:text-lg'
