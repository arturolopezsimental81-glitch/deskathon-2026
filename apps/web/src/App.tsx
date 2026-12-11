import { Notice, PromptBox, TopBar } from '@zene/ui'
import { useState } from 'react'

const BUILD_ID = import.meta.env.VITE_BUILD_ID as string

// Temporary home while the real screens are built on @zene/ui. User-facing text stays in Spanish.
export default function App() {
  const [prompt, setPrompt] = useState('')
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'))
  const toggleTheme = () => {
    document.documentElement.classList.toggle('dark')
    setDark(document.documentElement.classList.contains('dark'))
  }

  return (
    <div className="grid min-h-dvh grid-rows-[auto_1fr_auto]">
      <TopBar dark={dark} onToggleTheme={toggleTheme} />
      <main className="mx-auto grid w-full max-w-3xl content-center gap-8 px-4 py-12 md:px-8">
        <div className="grid gap-4">
          <h1 className="text-[56px] leading-none font-medium tracking-[-0.045em] lowercase md:text-display">
            describe un lugar. compártelo en <span className="text-primary">3d</span>.
          </h1>
          <p className="text-lg text-muted-foreground">Una frase basta. Te damos un enlace que se recorre en el celular.</p>
        </div>
        <PromptBox value={prompt} onChange={setPrompt} onSubmit={() => undefined} disabled />
        <Notice title="Estamos construyendo zene en el Deskathon 2026">Muy pronto podrás crear tu escena aquí.</Notice>
      </main>
      <footer className="px-4 pb-6 text-xs text-muted-foreground md:px-8">Huella del código: {BUILD_ID}</footer>
    </div>
  )
}
