import { describe, expect, it } from 'vitest'
import { leerSceneDoc, validarEscena, type Huella, type SceneDoc } from './index.ts'

const huellas = new Map<string, Huella>([
  ['kenney/altar', { w: 1, d: 1, alto: 1 }],
  ['kenney/estela', { w: 1, d: 2, alto: 2 }],
  ['kenney/vasija', { w: 1, d: 1, alto: 0.5 }],
])

const base = (): SceneDoc => ({
  version: 1,
  title: 'Templo maya',
  prompt: 'un templo maya con su plaza y un altar',
  grid: { w: 8, d: 8 },
  entrance: { x: 4, z: 0, side: 's' },
  walls: [],
  objects: [{ asset: 'kenney/altar', x: 3, y: 0, z: 4, rot: 0, scale: 1 }],
})

describe('leerSceneDoc', () => {
  it('acepta una escena bien formada', () => {
    const r = leerSceneDoc(base())
    expect(r.ok).toBe(true)
  })

  it('rechaza un giro que no es múltiplo de 90', () => {
    const doc = { ...base(), objects: [{ asset: 'kenney/altar', x: 1, y: 0, z: 1, rot: 45, scale: 1 }] }
    const r = leerSceneDoc(doc)
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.errores.join(' ')).toContain('rot')
  })

  it('rechaza más de 100 objetos y títulos largos', () => {
    const objetos = Array.from({ length: 101 }, () => ({ asset: 'kenney/altar', x: 0, y: 0, z: 0, rot: 0, scale: 1 }))
    const r = leerSceneDoc({ ...base(), title: 'x'.repeat(81), objects: objetos })
    expect(r.ok).toBe(false)
    if (!r.ok) {
      expect(r.errores.some((e) => e.startsWith('title'))).toBe(true)
      expect(r.errores.some((e) => e.startsWith('objects'))).toBe(true)
    }
  })

  it('rechaza algo que no es objeto', () => {
    expect(leerSceneDoc('templo').ok).toBe(false)
  })
})

describe('validarEscena', () => {
  it('no marca problemas en una escena correcta', () => {
    expect(validarEscena(base(), huellas)).toEqual([])
  })

  it('marca lo que se sale de la cuadrícula', () => {
    const doc = base()
    doc.objects = [{ asset: 'kenney/estela', x: 7, y: 0, z: 7, rot: 0, scale: 1 }]
    expect(validarEscena(doc, huellas).map((p) => p.tipo)).toContain('out_of_bounds')
  })

  it('usa la huella girada a 90 grados', () => {
    const doc = base()
    doc.objects = [{ asset: 'kenney/estela', x: 6, y: 0, z: 7, rot: 90, scale: 1 }]
    expect(validarEscena(doc, huellas)).toEqual([])
  })

  it('marca dos objetos encimados', () => {
    const doc = base()
    doc.objects.push({ asset: 'kenney/estela', x: 3, y: 0, z: 3, rot: 0, scale: 1 })
    const problemas = validarEscena(doc, huellas)
    expect(problemas).toHaveLength(1)
    expect(problemas[0]).toMatchObject({ tipo: 'overlap', objetos: [0, 1] })
  })

  it('acepta un objeto apoyado sobre otro', () => {
    const doc = base()
    doc.objects.push({ asset: 'kenney/vasija', x: 3, y: 1, z: 4, rot: 0, scale: 1 })
    expect(validarEscena(doc, huellas)).toEqual([])
  })

  it('marca un objeto que flota', () => {
    const doc = base()
    doc.objects.push({ asset: 'kenney/vasija', x: 5, y: 1, z: 5, rot: 0, scale: 1 })
    expect(validarEscena(doc, huellas).map((p) => p.tipo)).toEqual(['floating'])
  })

  it('marca lo que tapa la entrada', () => {
    const doc = base()
    doc.objects = [{ asset: 'kenney/altar', x: 4, y: 0, z: 0, rot: 0, scale: 1 }]
    expect(validarEscena(doc, huellas).map((p) => p.tipo)).toEqual(['blocks_entrance'])
  })

  it('marca un asset que no existe en el catálogo', () => {
    const doc = base()
    doc.objects = [{ asset: 'kenney/dragon', x: 1, y: 0, z: 1, rot: 0, scale: 1 }]
    expect(validarEscena(doc, huellas).map((p) => p.tipo)).toEqual(['unknown_asset'])
  })
})
