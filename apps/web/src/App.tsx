import { Logo, PromptBox } from '@zene/ui'
import { useState } from 'react'

const BUILD_ID = import.meta.env.VITE_BUILD_ID as string

// Temporary home while the real screens are built on @zene/ui. User-facing text stays in Spanish.
export default function App() {
  const [prompt, setPrompt] = useState('')

  return (
    <div className="mx-auto grid min-h-dvh max-w-3xl content-start gap-12 px-4 py-8 md:px-8 md:py-16">
      <Logo />
      <main className="grid gap-8">
        <div className="grid gap-3">
          <h1 className="text-display text-foreground">Describe un lugar. Compártelo en 3D.</h1>
          <p className="max-w-[56ch] text-body text-muted-foreground">
            Si quieres mostrar un lugar en clase, en un evento o a tu familia, escríbelo en una frase y un equipo de agentes
            lo arma para recorrerlo en el celular o ponerlo sobre la mesa.
          </p>
        </div>
        <PromptBox
          value={prompt}
          onChange={setPrompt}
          onSubmit={() => undefined}
          disabled
          disabledReason="Estamos construyendo Zene en el Deskathon 2026. Muy pronto podrás crear tu escena aquí."
        />
      </main>
      <footer className="text-small text-muted-foreground">Huella del código: {BUILD_ID}</footer>
    </div>
  )
}
