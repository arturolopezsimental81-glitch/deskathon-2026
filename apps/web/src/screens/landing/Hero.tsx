// Hero: the display title across the full width, then the box on the left and the real 3D scene on the
// right (next to the box, not under the title: the viewer is dragged and the title must not cover it).
// On wide screens (xl) the viewer is a layer behind the whole section, from under the box past the right
// edge (the section clips it), so a zoomed-in scene is not cut by a small frame: its edges fade out, the
// title lets drags through and the box stays on top. Its right edge (24% - 636px) keeps the layer centered
// on the old right column (50% + 318px), so the scene and its controls sit where they did. The section
// keeps its old height (about 1040 px). On tablets and phones the scene goes under the box. Entrance in parts, once, CSS only.

import type { ReactNode } from 'react'
import type { Translate } from '../../lib/i18n.ts'
import { heroDelay, heroEnter } from './motion.tsx'
import { WRAP } from './Section.tsx'

export function Hero({ t, ask, viewer }: { t: Translate; ask: ReactNode; viewer: ReactNode }) {
  return (
    <section aria-labelledby="landing-title" className="stage relative pt-24 xl:min-h-[1040px] xl:overflow-hidden pb-16 sm:pt-30 sm:pb-22 lg:pt-38 lg:pb-28">
      <div className={`${WRAP} grid gap-x-12 gap-y-10 lg:grid-cols-[minmax(0,540px)_minmax(0,1fr)] lg:items-start`}>
        <h1
          id="landing-title"
          className={`${heroEnter} font-display text-[clamp(40px,6.67vw,96px)] leading-[0.96] font-medium tracking-[-0.05em] text-balance lowercase lg:col-span-2 xl:pointer-events-none xl:relative xl:z-10`}
          style={heroDelay(0)}
        >
          <span className="block">{t('landing.title.line1')}</span>{' '}
          <span className="block">
            {t('landing.title.line2')}
            <span className="text-primary">{t('landing.title.accent')}</span>.
          </span>
        </h1>
        <div className="grid max-w-[640px] content-start gap-6 sm:gap-8 xl:relative xl:z-10">
          <p className={`${heroEnter} max-w-[52ch] text-base text-pretty text-muted-foreground sm:text-lg`} style={heroDelay(1)}>
            {t('landing.subtitle')}
          </p>
          <div className={heroEnter} style={heroDelay(2)}>
            {ask}
          </div>
        </div>
        <div className={`${heroEnter} motion-safe:[animation-duration:calc(var(--duration-in)*3)] lg:-mr-12 xl:absolute xl:inset-y-0 xl:right-[calc(24%-636px)] xl:left-[24%] xl:z-0 xl:mr-0`} style={heroDelay(4)}>
          {viewer}
        </div>
      </div>
    </section>
  )
}
