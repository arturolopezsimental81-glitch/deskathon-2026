// Home (RF-FE-01, RF-UX-04): one action, describe a place. An example fills the box and does not send.

import { ExampleChip, PromptBox } from '@zene/ui'
import { useState } from 'react'
import type { Api } from '../lib/api.ts'
import { useDictation } from '../lib/dictation.ts'
import { rememberScene } from '../lib/scene-memory.ts'

const EXAMPLES = [
  { label: 'Templo maya', prompt: 'Un templo maya con su plaza y un altar al centro, para la clase de historia.' },
  { label: 'Castillo de cuento', prompt: 'Un castillo de cuento con torres, un patio y una fuente.' },
  { label: 'Cuarto de museo', prompt: 'Un cuarto de museo con vitrinas, una escultura al centro y bancas.' },
] as const

export function Home({ api, navigate }: { api: Api; navigate: (path: string) => void }) {
  const [prompt, setPrompt] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | undefined>()
  const dictation = useDictation(setPrompt)

  const submit = async (text: string) => {
    if (dictation.dictating) dictation.stop()
    setSending(true)
    setError(undefined)
    const r = await api.createScene(text)
    setSending(false)
    if (!r.ok) {
      setError(r.message)
      return
    }
    rememberScene(r.value.id, { slug: r.value.slug, prompt: text })
    const edit = new URL(r.value.edit_url)
    navigate(`${edit.pathname}${edit.search}`)
  }

  return (
    <main className="mx-auto grid w-full max-w-3xl content-center gap-8 px-4 py-12 md:px-8">
      <div className="grid gap-4">
        <h1 className="text-[56px] leading-none font-medium tracking-[-0.045em] lowercase md:text-display">
          describe un lugar. compártelo en <span className="text-primary">3d</span>.
        </h1>
        <p className="text-lg text-muted-foreground">Una frase basta. Te damos un enlace que se recorre en el celular.</p>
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
        error={error}
      />
      <div className="grid gap-3">
        <p className="text-sm text-muted-foreground">O empieza con un ejemplo y cámbialo a tu gusto:</p>
        <div className="flex flex-wrap gap-2">
          {EXAMPLES.map((ex) => (
            <ExampleChip
              key={ex.label}
              label={ex.label}
              thumbnail={null}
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
