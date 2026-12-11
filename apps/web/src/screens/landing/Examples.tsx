// «Empieza con un ejemplo»: the three real scenes with the full sentence that made each one. «Usar este
// ejemplo» fills the hero box without sending; «Ver en 3D» opens the scene in the hero viewer.

import { Button } from '@zene/ui'
import { ArrowUp, Box } from 'lucide-react'
import type { Translate } from '../../lib/i18n.ts'
import { EXAMPLES, type Example } from './examples.ts'
import { HERO_VIEWER_ID } from './HeroViewer.tsx'
import { Reveal } from './motion.tsx'
import type { SceneKey } from './scenes.ts'
import { H3, Section, SectionHead } from './Section.tsx'

export const HERO_ASK_ID = 'landing-ask'

export function Examples({
  t,
  scene,
  can3d,
  onUse,
  onView3d,
}: {
  t: Translate
  scene: SceneKey
  /** «Ver en 3D» only shows where the viewer can draw 3D. */
  can3d: boolean
  onUse: (example: Example) => void
  onView3d: (key: SceneKey) => void
}) {
  return (
    <Section id="landing-examples" surface="card">
      <SectionHead id="landing-examples" title={t('landing.ex.title')} lead={t('landing.ex.lead')} />
      <ul className="grid max-w-[480px] gap-6 md:max-w-none md:grid-cols-3">
        {EXAMPLES.map((ex, i) => (
          <Reveal as="li" key={ex.id} index={i}>
            <article className="group grid h-full grid-rows-[auto_1fr] overflow-hidden rounded-lg border bg-background">
              <div className="stage grid aspect-[16/10] place-items-center border-b md:aspect-[4/3]">
                <img
                  src={ex.thumb}
                  alt={t(ex.altKey)}
                  width={330}
                  height={330}
                  loading="lazy"
                  className="aspect-square w-[42%] transition-transform duration-(--duration-out) ease-zene group-focus-within:-translate-y-1 group-focus-within:duration-(--duration-in) md:w-[56%] [@media(hover:hover)_and_(pointer:fine)]:group-hover:-translate-y-1 [@media(hover:hover)_and_(pointer:fine)]:group-hover:duration-(--duration-in) motion-reduce:transition-none motion-reduce:translate-none"
                />
              </div>
              <div className="grid content-start gap-2 p-6">
                <h3 className={H3}>{t(ex.labelKey)}</h3>
                <p className="text-sm text-muted-foreground">«{t(ex.promptKey)}»</p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <Button variant="secondary" aria-controls={HERO_ASK_ID} onClick={() => onUse(ex)}>
                    <ArrowUp aria-hidden="true" />
                    {t('landing.ex.use')}
                  </Button>
                  {can3d ? (
                    <Button variant="ghost" aria-pressed={scene === ex.scene} aria-controls={HERO_VIEWER_ID} onClick={() => onView3d(ex.scene)}>
                      <Box aria-hidden="true" />
                      {t('landing.ex.view3d')}
                    </Button>
                  ) : null}
                </div>
              </div>
            </article>
          </Reveal>
        ))}
      </ul>
    </Section>
  )
}
