// Home (RF-FE-01, RF-UX-04): one action, describe a place. An example fills the box and does not send.
// At /crear. `initialPrompt` (the landing's `?prompt=`) leaves the box written and focused, not sent.

import { ExampleChip, PromptBox } from '@zene/ui'
import { useEffect, useRef, useState } from 'react'
import type { Api } from '../lib/api.ts'
import { useDictation } from '../lib/dictation.ts'
import { apiErrorText, useLang, type ApiError } from '../lib/i18n.ts'
import { rememberScene } from '../lib/scene-memory.ts'
import { promptLabels } from '../lib/ui-labels.ts'
import { EXAMPLES as LANDING_EXAMPLES } from './landing/examples.ts'

const EXAMPLES = ['maya', 'castle', 'museum'] as const
// Same thumbnails as the landing's examples (each one is a picture of the scene that sentence made).
const THUMBS = Object.fromEntries(LANDING_EXAMPLES.map((ex) => [ex.id, ex.thumb]))

export function Home({ api, navigate, initialPrompt = '' }: { api: Api; navigate: (path: string) => void; initialPrompt?: string }) {
  const { lang, t } = useLang()
  const examples = EXAMPLES.map((id) => ({ id, label: t(`home.example.${id}.label`), prompt: t(`home.example.${id}.prompt`) }))
  const [prompt, setPrompt] = useState(initialPrompt)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<ApiError | undefined>()
  const dictation = useDictation(setPrompt)
  const main = useRef<HTMLElement | null>(null)

  useEffect(() => {
    if (!initialPrompt) return
    const box = main.current?.querySelector('textarea')
    box?.focus()
    box?.setSelectionRange(box.value.length, box.value.length)
  }, [initialPrompt])

  const submit = async (text: string) => {
    if (dictation.dictating) dictation.stop()
    setSending(true)
    setError(undefined)
    const r = await api.createScene(text)
    setSending(false)
    if (!r.ok) {
      setError(r)
      return
    }
    rememberScene(r.value.id, { slug: r.value.slug, prompt: text })
    const edit = new URL(r.value.edit_url)
    navigate(`${edit.pathname}${edit.search}`)
  }

  return (
    <main ref={main} className="mx-auto grid w-full max-w-3xl content-center gap-8 px-4 py-12 md:px-8">
      <div className="grid gap-4">
        <h1 className="text-[56px] leading-none font-medium tracking-[-0.045em] lowercase md:text-display">
          {t('home.title.before')}
          <span className="text-primary">{t('home.title.accent')}</span>.
        </h1>
        <p className="text-lg text-muted-foreground">{t('home.subtitle')}</p>
      </div>
      <PromptBox
        value={prompt}
        onChange={(v) => {
          setPrompt(v)
          if (error) setError(undefined)
        }}
        onSubmit={(v) => void submit(v)}
        onDictate={dictation.supported ? () => (dictation.dictating ? dictation.stop() : dictation.start(prompt)) : undefined}
        dictating={dictation.dictating}
        sending={sending}
        error={error ? apiErrorText(lang, error) : undefined}
        label={t('prompt.label')}
        placeholder={t('prompt.placeholder')}
        sendLabel={t('prompt.send')}
        labels={promptLabels(t)}
      />
      <div className="grid gap-3">
        <p className="text-sm text-muted-foreground">{t('home.examples')}</p>
        <div className="flex flex-wrap gap-2">
          {examples.map((ex) => (
            <ExampleChip
              key={ex.id}
              label={ex.label}
              thumbnail={THUMBS[ex.id] ? <img src={THUMBS[ex.id]} alt="" width={36} height={36} className="size-full object-cover" /> : null}
              pressed={prompt === ex.prompt}
              disabled={sending}
              onSelect={() => setPrompt(ex.prompt)}
            />
          ))}
        </div>
      </div>
    </main>
  )
}
