import { useState } from 'react'

const BUILD_ID = import.meta.env.VITE_BUILD_ID as string
const LIMITE_PEDIDO = 500

export default function App() {
  const [pedido, setPedido] = useState('')

  return (
    <>
      <main>
        <h1>Zene</h1>
        <p className="lead">
          Describe un lugar y un equipo de agentes lo arma en 3D, lo revisa y te lo entrega con un QR para
          recorrerlo en el celular o ponerlo sobre la mesa.
        </p>
        <form className="pedido" onSubmit={(e) => e.preventDefault()}>
          <label htmlFor="pedido">¿Qué lugar quieres mostrar?</label>
          <textarea
            id="pedido"
            value={pedido}
            maxLength={LIMITE_PEDIDO}
            placeholder="Un templo maya con su plaza, un altar al centro y una estela junto a la escalera"
            onChange={(e) => setPedido(e.target.value)}
          />
          <button type="submit" disabled>
            Armar escena
          </button>
          <p className="aviso">Estamos construyendo Zene en el Deskathon 2026. Muy pronto podrás armar tu escena aquí.</p>
        </form>
      </main>
      <footer>Huella del código: {BUILD_ID}</footer>
    </>
  )
}
