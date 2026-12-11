// The request box of the landing: the real PromptBox («Crear escena», the page's only primary action)
// and, in the hero, the three example chips. The same box closes the page. It creates nothing itself:
// sending opens the creator with the text, also empty. An example fills the box and never sends
// (DESIGN.md, «Prevención de errores»).

import { ExampleChip, PromptBox } from '@zene/ui'
import type { Ref } from 'react'
import type { Translate } from '../../lib/i18n.ts'
import { promptLabels } from '../../lib/ui-labels.ts'
import { EXAMPLES, type Example } from './examples.ts'

export interface AskBoxProps {
  t: Translate
  value: string
  onChange: (value: string) => void
  /** Gets the text, or '' with an empty box: the landing hands it to the creator. */
  onSubmit: (value: string) => void
  /** Undefined when the browser has no dictation. */
  onDictate?: () => void
  dictating: boolean
  /** Shows the example chips under the box. */
  withExamples?: boolean
  onExample?: (example: Example) => void
  /** Changes to replay the short green highlight over the box (an example just arrived). */
  flashKey?: number
  /** Called on any key or pointer inside the box: an example being typed completes at once. */
  onInteract?: () => void
  ref?: Ref<HTMLDivElement>
}

export function AskBox({ t, value, onChange, onSubmit, onDictate, dictating, withExamples = false, onExample, flashKey = 0, onInteract, ref }: AskBoxProps) {
  const examplesLabel = withExamples ? 'landing-examples-label' : undefined
  return (
    <div ref={ref} className="grid gap-4" onKeyDownCapture={onInteract} onPointerDownCapture={onInteract}>
      <div className="relative">
        <p className="pointer-events-none absolute top-3 left-4 z-10 text-sm font-medium text-foreground" aria-hidden="true">
          {t('landing.prompt.label')}
        </p>
        <PromptBox
          value={value}
          onChange={onChange}
          onSubmit={onSubmit}
          onDictate={onDictate}
          dictating={dictating}
          allowEmpty
          label={t('landing.prompt.label')}
          placeholder={t('landing.prompt.placeholder')}
          sendLabel={t('prompt.send')}
          sendAriaLabel={t('landing.prompt.send')}
          labels={promptLabels(t)}
          className="[&_textarea]:pt-9"
        />
        {flashKey > 0 ? (
          <span
            key={flashKey}
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-full rounded-xl bg-primary/10 opacity-0 motion-safe:animate-[landing-flash_640ms_var(--ease-out)]"
          />
        ) : null}
      </div>
      {withExamples ? (
        <div className="grid gap-3">
          <p id={examplesLabel} className="text-sm text-muted-foreground">
            {t('landing.examples')}
          </p>
          <div role="group" aria-labelledby={examplesLabel} className="flex flex-wrap gap-2">
            {EXAMPLES.map((ex) => {
              const prompt = t(ex.promptKey)
              return (
                <ExampleChip
                  key={ex.id}
                  label={t(ex.labelKey)}
                  thumbnail={<img src={ex.thumb} alt="" width={36} height={36} className="size-full object-cover" />}
                  pressed={value === prompt}
                  onSelect={() => onExample?.(ex)}
                />
              )
            })}
          </div>
        </div>
      ) : null}
    </div>
  )
}
