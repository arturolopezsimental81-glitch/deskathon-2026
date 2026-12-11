import { describe, expect, it } from 'vitest'
import { calcularTransformaciones, CELDA_M, huellaEnCeldas, type Huella, type SceneDoc } from './index.ts'

const huellas = new Map<string, Huella>([
  ['kenney/altar', { w: 1, d: 1, alto: 1 }],
  ['kenney/estela', { w: 1, d: 2, alto: 2 }],
  ['kenney/banca', { w: 3, d: 1, alto: 0.5 }],
])

const escena = (objects: SceneDoc['objects']): SceneDoc => ({
  version: 1,
  title: 'Templo maya',
  prompt: 'un templo maya con su plaza y un altar',
  grid: { w: 8, d: 8 },
  entrance: { x: 4, z: 0, side: 's' },
  walls: [],
  objects,
})

describe('RF-CORE-02 calcularTransformaciones', () => {
  it('RF-CORE-02 pone el objeto en el centro de su huella, en metros', () => {
    const [t] = calcularTransformaciones(escena([{ asset: 'kenney/estela', x: 2, y: 0, z: 5, rot: 0, scale: 1 }]), huellas)
    expect(t?.posicion).toEqual([2.5 * CELDA_M, 0, 6 * CELDA_M])
    expect(t?.giroY).toBe(0)
    expect(t?.escala).toBe(1)
    expect(t?.celdas).toEqual({ x0: 2, z0: 5, x1: 3, z1: 7 })
  })

  it('RF-CORE-02 a 90 grados intercambia ancho y fondo y gira en radianes', () => {
    const [t] = calcularTransformaciones(escena([{ asset: 'kenney/estela', x: 2, y: 0, z: 5, rot: 90, scale: 1 }]), huellas)
    expect(t?.celdas).toEqual({ x0: 2, z0: 5, x1: 4, z1: 6 })
    expect(t?.posicion).toEqual([3 * CELDA_M, 0, 5.5 * CELDA_M])
    expect(t?.giroY).toBeCloseTo(Math.PI / 2)
  })

  it('RF-CORE-02 a 270 grados el giro queda en radianes y la huella igual que a 90', () => {
    const [t] = calcularTransformaciones(escena([{ asset: 'kenney/banca', x: 0, y: 0, z: 0, rot: 270, scale: 1 }]), huellas)
    expect(t?.celdas).toEqual({ x0: 0, z0: 0, x1: 1, z1: 3 })
    expect(t?.giroY).toBeCloseTo((3 * Math.PI) / 2)
  })

  it('RF-CORE-02 un objeto apilado conserva su altura y su centro en planta', () => {
    const doc = escena([
      { asset: 'kenney/altar', x: 3, y: 0, z: 4, rot: 0, scale: 1 },
      { asset: 'kenney/altar', x: 3, y: 1, z: 4, rot: 0, scale: 1 },
    ])
    const [abajo, arriba] = calcularTransformaciones(doc, huellas)
    expect(arriba?.posicion).toEqual([3.5 * CELDA_M, 1, 4.5 * CELDA_M])
    expect(arriba?.posicion[0]).toBe(abajo?.posicion[0])
    expect(arriba?.posicion[2]).toBe(abajo?.posicion[2])
  })

  it('RF-CORE-02 con escala redondea la huella a celdas completas y centra el objeto', () => {
    const [t] = calcularTransformaciones(escena([{ asset: 'kenney/altar', x: 1, y: 0, z: 1, rot: 0, scale: 1.5 }]), huellas)
    expect(t?.celdas).toEqual({ x0: 1, z0: 1, x1: 3, z1: 3 })
    expect(t?.posicion).toEqual([2 * CELDA_M, 0, 2 * CELDA_M])
    expect(t?.escala).toBe(1.5)
  })

  it('RF-CORE-02 omite los assets que no están en el catálogo y conserva el índice de los demás', () => {
    const doc = escena([
      { asset: 'kenney/no-existe', x: 0, y: 0, z: 0, rot: 0, scale: 1 },
      { asset: 'kenney/altar', x: 3, y: 0, z: 4, rot: 0, scale: 1 },
    ])
    const ts = calcularTransformaciones(doc, huellas)
    expect(ts).toHaveLength(1)
    expect(ts[0]?.indice).toBe(1)
    expect(ts[0]?.asset).toBe('kenney/altar')
  })

  it('RF-CORE-02 huellaEnCeldas nunca da menos de una celda', () => {
    expect(huellaEnCeldas({ asset: 'kenney/altar', x: 0, y: 0, z: 0, rot: 0, scale: 0.25 }, { w: 1, d: 1, alto: 1 })).toEqual({ w: 1, d: 1 })
  })
})
