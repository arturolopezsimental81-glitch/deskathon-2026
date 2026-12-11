import { useState } from 'react'

const BUILD_ID = import.meta.env.VITE_BUILD_ID as string
const PROMPT_MAX_LENGTH = 500

// User-facing text stays in Spanish (rule 8 in CLAUDE.md).
export default function App() {
  const [prompt, setPrompt] = useState('')

  return (
    <>
      <main>
        <h1>Zene</h1>
        <p className="lead">
          Describe un lugar y un equipo de agentes lo arma en 3D, lo revisa y te lo entrega con un QR para
          recorrerlo en el celular o ponerlo sobre la mesa.
        </p>
        <form className="prompt-form" onSubmit={(e) => e.preventDefault()}>
          <label htmlFor="prompt">¿Qué lugar quieres mostrar?</label>
          <textarea
            id="prompt"
            value={prompt}
            maxLength={PROMPT_MAX_LENGTH}
            placeholder="Un templo maya con su plaza, un altar al centro y una estela junto a la escalera"
            onChange={(e) => setPrompt(e.target.value)}
          />
          <button type="submit" disabled>
            Armar escena
          </button>
          <p className="notice">Estamos construyendo Zene en el Deskathon 2026. Muy pronto podrás armar tu escena aquí.</p>
        </form>
      </main>
      <footer>Huella del código: {BUILD_ID}</footer>
    </>
  )
}
