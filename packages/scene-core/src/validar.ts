// Validador de la escena: el código decide si algo flota, se encima, se sale o tapa la entrada.
// Los problemas regresan al modelo como datos tipados para que corrija.

import type { ObjetoEscena, SceneDoc } from './scene-doc.ts'

/** Huella de un asset del catálogo, en celdas, y su altura en metros, a escala 1. */
export interface Huella {
  w: number
  d: number
  alto: number
}

export type TipoProblema = 'overlap' | 'floating' | 'out_of_bounds' | 'blocks_entrance' | 'unknown_asset'

export interface Problema {
  tipo: TipoProblema
  /** Índices de los objetos involucrados en `objects`. */
  objetos: number[]
  mensaje: string
}

const TOLERANCIA_APOYO_M = 0.05

interface Caja {
  x0: number
  z0: number
  x1: number
  z1: number
  y0: number
  y1: number
}

function caja(o: ObjetoEscena, h: Huella): Caja {
  const girado = o.rot === 90 || o.rot === 270
  const w = Math.max(1, Math.ceil((girado ? h.d : h.w) * o.scale))
  const d = Math.max(1, Math.ceil((girado ? h.w : h.d) * o.scale))
  return { x0: o.x, z0: o.z, x1: o.x + w, z1: o.z + d, y0: o.y, y1: o.y + h.alto * o.scale }
}

const seTocanEnPlanta = (a: Caja, b: Caja) => a.x0 < b.x1 && b.x0 < a.x1 && a.z0 < b.z1 && b.z0 < a.z1
const seTocanEnAltura = (a: Caja, b: Caja) => a.y0 < b.y1 && b.y0 < a.y1

/** Revisa la escena completa. Una lista vacía quiere decir que pasa. */
export function validarEscena(doc: SceneDoc, huellas: ReadonlyMap<string, Huella>): Problema[] {
  const problemas: Problema[] = []
  const cajas: (Caja | null)[] = doc.objects.map((o, i) => {
    const h = huellas.get(o.asset)
    if (!h) {
      problemas.push({ tipo: 'unknown_asset', objetos: [i], mensaje: `${o.asset} no está en el catálogo` })
      return null
    }
    return caja(o, h)
  })

  cajas.forEach((c, i) => {
    if (!c) return
    const nombre = doc.objects[i]?.asset ?? `objeto ${i}`
    if (c.x1 > doc.grid.w || c.z1 > doc.grid.d) {
      problemas.push({ tipo: 'out_of_bounds', objetos: [i], mensaje: `${nombre} se sale de la cuadrícula` })
    }
    const { x, z } = doc.entrance
    if (c.y0 < TOLERANCIA_APOYO_M && x >= c.x0 && x < c.x1 && z >= c.z0 && z < c.z1) {
      problemas.push({ tipo: 'blocks_entrance', objetos: [i], mensaje: `${nombre} tapa la entrada` })
    }
    if (c.y0 > TOLERANCIA_APOYO_M) {
      const apoyado = cajas.some(
        (b, j) => j !== i && b !== null && seTocanEnPlanta(c, b) && Math.abs(b.y1 - c.y0) <= TOLERANCIA_APOYO_M,
      )
      if (!apoyado) problemas.push({ tipo: 'floating', objetos: [i], mensaje: `${nombre} flota a ${c.y0} m` })
    }
    for (let j = i + 1; j < cajas.length; j++) {
      const b = cajas[j]
      if (b && seTocanEnPlanta(c, b) && seTocanEnAltura(c, b)) {
        const otro = doc.objects[j]?.asset ?? `objeto ${j}`
        problemas.push({ tipo: 'overlap', objetos: [i, j], mensaje: `${nombre} se encima con ${otro}` })
      }
    }
  })
  return problemas
}
