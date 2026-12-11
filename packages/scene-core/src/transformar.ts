// De celdas a metros: el modelo elige celda, giro y escala; aquí se calcula la posición exacta.
// El visor, el ensamblador de .glb y el panel de Deska usan este mismo cálculo.
//
// Convenciones:
// - 1 celda mide CELDA_M metros. El origen es la esquina de la celda (0, 0) a nivel del piso.
// - X crece con `x` y Z crece con `z` de la cuadrícula. Y es la altura.
// - Cada asset del catálogo tiene su origen en el centro de su base (lo deja así import-assets).
// - El giro es sobre Y, en radianes, en el sentido de three.js y glTF.

import type { ObjetoEscena, SceneDoc } from './scene-doc.ts'

/** Metros que mide una celda de la cuadrícula. */
export const CELDA_M = 1

/** Huella de un asset del catálogo, en celdas, y su altura en metros, a escala 1. */
export interface Huella {
  w: number
  d: number
  alto: number
}

/** Celdas que ocupa un objeto con su giro y su escala. Nunca menos de una por lado. */
export function huellaEnCeldas(o: ObjetoEscena, h: Huella): { w: number; d: number } {
  const girado = o.rot === 90 || o.rot === 270
  return {
    w: Math.max(1, Math.ceil((girado ? h.d : h.w) * o.scale)),
    d: Math.max(1, Math.ceil((girado ? h.w : h.d) * o.scale)),
  }
}

export interface Transformacion {
  /** Índice del objeto en `doc.objects`. */
  indice: number
  asset: string
  /** Centro de la base en metros: [x, y, z]. */
  posicion: [number, number, number]
  /** Giro sobre Y en radianes. */
  giroY: number
  escala: number
  /** Celdas ocupadas: de x0 a x1 y de z0 a z1, sin incluir x1 ni z1. */
  celdas: { x0: number; z0: number; x1: number; z1: number }
}

/**
 * Calcula la posición exacta de cada objeto. Los assets que no están en el catálogo se omiten:
 * el validador ya los marca como `unknown_asset`.
 */
export function calcularTransformaciones(doc: SceneDoc, huellas: ReadonlyMap<string, Huella>): Transformacion[] {
  const resultado: Transformacion[] = []
  doc.objects.forEach((o, indice) => {
    const h = huellas.get(o.asset)
    if (!h) return
    const { w, d } = huellaEnCeldas(o, h)
    resultado.push({
      indice,
      asset: o.asset,
      posicion: [(o.x + w / 2) * CELDA_M, o.y, (o.z + d / 2) * CELDA_M],
      giroY: (o.rot * Math.PI) / 180,
      escala: o.scale,
      celdas: { x0: o.x, z0: o.z, x1: o.x + w, z1: o.z + d },
    })
  })
  return resultado
}
