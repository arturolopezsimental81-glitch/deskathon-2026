// Contrato SceneDoc: lo que comparten el agente, el motor, la web, el CLI y el panel de Deska.
// Seguro para el sandbox de Deska: sin APIs de Node, sin fetch, sin eval.

export const LIMITES = {
  titulo: 80,
  prompt: 500,
  asset: 80,
  muros: 40,
  objetos: 100,
  celdasMax: 64,
} as const

export type Lado = 'n' | 's' | 'e' | 'o'
export type Giro = 0 | 90 | 180 | 270

export interface Muro {
  from: [number, number]
  to: [number, number]
}

export interface ObjetoEscena {
  /** Id del catálogo, por ejemplo `kenney/altar_01`. */
  asset: string
  /** Celda de la esquina menor de la huella. */
  x: number
  z: number
  /** Altura en metros. Mayor que 0 solo si se apoya sobre otro objeto. */
  y: number
  rot: Giro
  scale: number
}

export interface SceneDoc {
  version: number
  title: string
  prompt: string
  grid: { w: number; d: number }
  entrance: { x: number; z: number; side: Lado }
  walls: Muro[]
  objects: ObjetoEscena[]
}

export type Lectura<T> = { ok: true; valor: T } | { ok: false; errores: string[] }

const LADOS: readonly Lado[] = ['n', 's', 'e', 'o']
const GIROS: readonly number[] = [0, 90, 180, 270]

const esObjeto = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v)

const esEntero = (v: unknown, min: number, max: number): v is number =>
  typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max

const esNumero = (v: unknown, min: number, max: number): v is number =>
  typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max

const esTexto = (v: unknown, max: number, vacioOk = false): v is string =>
  typeof v === 'string' && v.length <= max && (vacioOk || v.trim().length > 0)

function leerObjeto(v: unknown, i: number, errores: string[]): ObjetoEscena | null {
  const donde = `objects[${i}]`
  if (!esObjeto(v)) {
    errores.push(`${donde} no es un objeto`)
    return null
  }
  const { asset, x, y, z, rot, scale } = v
  const antes = errores.length
  if (!esTexto(asset, LIMITES.asset)) errores.push(`${donde}.asset debe ser texto de hasta ${LIMITES.asset}`)
  if (!esEntero(x, 0, LIMITES.celdasMax)) errores.push(`${donde}.x debe ser una celda entera`)
  if (!esEntero(z, 0, LIMITES.celdasMax)) errores.push(`${donde}.z debe ser una celda entera`)
  if (!esNumero(y, 0, 50)) errores.push(`${donde}.y debe estar entre 0 y 50 metros`)
  if (typeof rot !== 'number' || !GIROS.includes(rot)) errores.push(`${donde}.rot debe ser 0, 90, 180 o 270`)
  if (!esNumero(scale, 0.25, 4)) errores.push(`${donde}.scale debe estar entre 0.25 y 4`)
  if (errores.length > antes) return null
  return { asset: asset as string, x: x as number, y: y as number, z: z as number, rot: rot as Giro, scale: scale as number }
}

function leerMuro(v: unknown, i: number, errores: string[]): Muro | null {
  const donde = `walls[${i}]`
  const esPunto = (p: unknown): p is [number, number] =>
    Array.isArray(p) && p.length === 2 && p.every((n) => esEntero(n, 0, LIMITES.celdasMax))
  if (!esObjeto(v) || !esPunto(v.from) || !esPunto(v.to)) {
    errores.push(`${donde} debe tener from y to como [x, z] enteros`)
    return null
  }
  return { from: v.from, to: v.to }
}

/** Lee un SceneDoc que viene de fuera (modelo, CLI, acción de Deska) y dice qué está mal. */
export function leerSceneDoc(entrada: unknown): Lectura<SceneDoc> {
  const errores: string[] = []
  if (!esObjeto(entrada)) return { ok: false, errores: ['La escena debe ser un objeto'] }
  const { version, title, prompt, grid, entrance, walls, objects } = entrada

  if (!esEntero(version, 1, 10_000)) errores.push('version debe ser un entero desde 1')
  if (!esTexto(title, LIMITES.titulo)) errores.push(`title debe ser texto de 1 a ${LIMITES.titulo}`)
  if (!esTexto(prompt, LIMITES.prompt)) errores.push(`prompt debe ser texto de 1 a ${LIMITES.prompt}`)

  const gridOk = esObjeto(grid) && esEntero(grid.w, 2, LIMITES.celdasMax) && esEntero(grid.d, 2, LIMITES.celdasMax)
  if (!gridOk) errores.push(`grid debe tener w y d enteros de 2 a ${LIMITES.celdasMax}`)

  const entradaOk =
    esObjeto(entrance) &&
    esEntero(entrance.x, 0, LIMITES.celdasMax) &&
    esEntero(entrance.z, 0, LIMITES.celdasMax) &&
    typeof entrance.side === 'string' &&
    (LADOS as readonly string[]).includes(entrance.side)
  if (!entradaOk) errores.push('entrance debe tener x, z enteros y side n, s, e u o')

  const muros: Muro[] = []
  if (!Array.isArray(walls) || walls.length > LIMITES.muros) {
    errores.push(`walls debe ser una lista de hasta ${LIMITES.muros}`)
  } else {
    walls.forEach((m, i) => {
      const muro = leerMuro(m, i, errores)
      if (muro) muros.push(muro)
    })
  }

  const objetos: ObjetoEscena[] = []
  if (!Array.isArray(objects) || objects.length > LIMITES.objetos) {
    errores.push(`objects debe ser una lista de hasta ${LIMITES.objetos}`)
  } else {
    objects.forEach((o, i) => {
      const obj = leerObjeto(o, i, errores)
      if (obj) objetos.push(obj)
    })
  }

  if (errores.length > 0) return { ok: false, errores }
  const g = grid as { w: number; d: number }
  const e = entrance as { x: number; z: number; side: Lado }
  return {
    ok: true,
    valor: {
      version: version as number,
      title: title as string,
      prompt: prompt as string,
      grid: { w: g.w, d: g.d },
      entrance: { x: e.x, z: e.z, side: e.side },
      walls: muros,
      objects: objetos,
    },
  }
}
