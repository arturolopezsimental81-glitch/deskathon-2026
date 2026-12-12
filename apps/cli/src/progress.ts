// What the CLI prints on stderr while the agents work, in Spanish (RF-05, RF-UX-02).
// Same rules as the web timeline (`apps/web/src/lib/timeline.ts`): the event's `message` is an internal
// note in English and is never shown. The sentence comes from agent + kind + data.step and the numbers in
// data. The agent name follows the design system: validator and meshy show as «Constructor», because the
// worker's validator agent builds the .glb files (data.step 'build') and applies the fixes.

import type { SceneEvent } from './api.ts'

const AGENT_NAMES: Record<string, string> = {
  planner: 'Planificador',
  placer: 'Buscador',
  validator: 'Constructor',
  reviewer: 'Revisor',
  meshy: 'Constructor',
}

type Data = Record<string, unknown>

const num = (d: Data, key: string): number | null => {
  const v = d[key]
  if (typeof v === 'number' && Number.isFinite(v)) return v
  if (Array.isArray(v)) return v.length
  return null
}

/** "1 objeto" / "3 objetos". */
const count = (n: number, one: string, other: string) => `${n} ${n === 1 ? one : other}`

const ISSUE_NAMES: Record<string, string> = {
  overlap: 'piezas encimadas',
  floating: 'piezas flotando',
  out_of_bounds: 'piezas fuera del terreno',
  blocks_entrance: 'la entrada tapada',
  unknown_asset: 'piezas que no están en el catálogo',
}

function issueNames(d: Data): string[] {
  const raw = Array.isArray(d['issues']) ? d['issues'] : Array.isArray(d['types']) ? d['types'] : []
  const types = raw.map((i) => (typeof i === 'string' ? i : typeof i === 'object' && i !== null ? (i as Data)['type'] : null))
  return [...new Set(types.filter((t): t is string => typeof t === 'string' && t in ISSUE_NAMES))].map((t) => ISSUE_NAMES[t] as string)
}

const joinList = (parts: string[]) => (parts.length <= 1 ? (parts[0] ?? '') : `${parts.slice(0, -1).join(', ')} y ${parts[parts.length - 1]}`)

const SCULPT_REASONS: Record<string, string> = {
  cap: 'Se llegó al tope de piezas de hoy.',
  failed: 'Meshy no pudo hacerla.',
  timeout: 'Meshy tardó demasiado.',
}

function sculpt(d: Data): string {
  const label = typeof d['label'] === 'string' && d['label'] ? d['label'] : '—'
  if (d['status'] === 'requested') return `Pedí a Meshy la pieza que falta: ${label}. Mientras se hace, sale como caja.`
  if (d['status'] === 'ready') return `Llegó la pieza hecha con Meshy: ${label}. Armo otra versión con ella.`
  const reason = typeof d['reason'] === 'string' ? SCULPT_REASONS[d['reason']] : undefined
  return `La pieza ${label} se queda como caja.${reason ? ` ${reason}` : ''}`
}

function plan(d: Data): string {
  const objects = num(d, 'objects')
  const missing = num(d, 'missing')
  const step = d['step']
  if (step === 'search') {
    const pieces = num(d, 'assets') ?? objects
    const base = pieces === null ? 'Busqué las piezas en el catálogo.' : `Busqué ${count(pieces, 'pieza', 'piezas')} en el catálogo.`
    if (!missing) return base
    return `${base} ${missing === 1 ? '1 no está y saldrá como caja.' : `${missing} no están y saldrán como caja.`}`
  }
  if (step === 'check') {
    const issues = num(d, 'issues') ?? 0
    const what = objects === null ? 'Revisé la escena' : `Revisé ${count(objects, 'objeto', 'objetos')}`
    const stopped = d['stopped'] === 'turns' ? ' Me detuve por el tope de intentos.' : d['stopped'] === 'cost' ? ' Me detuve por el tope de costo.' : ''
    const text = issues === 0 ? `${what}, sin problemas.` : `${what}: ${issues === 1 ? '1 problema quedó' : `${issues} problemas quedaron`} sin resolver.`
    return `${text}${stopped}`
  }
  if (step === 'sculpt') return sculpt(d)
  if (step === 'build') {
    const base = objects === null ? 'Armé la escena.' : `Armé la escena con ${count(objects, 'objeto', 'objetos')}.`
    if (!missing) return base
    return `${base} ${missing === 1 ? '1 salió como caja.' : `${missing} salieron como caja.`}`
  }
  if (d['edit'] === true) return 'Preparé los cambios que pediste.'
  return objects === null ? 'Planeé la escena y elegí las piezas.' : `Planeé la escena con ${count(objects, 'objeto', 'objetos')}.`
}

function sentence(e: SceneEvent): string {
  const d: Data = e.data ?? {}
  const objects = num(d, 'objects')
  switch (e.kind) {
    case 'plan':
      return plan(d)
    case 'reject': {
      const n = num(d, 'issues')
      if (n === null) return 'Encontré un problema en el acomodo y lo mandé a corregir.'
      const names = issueNames(d)
      return `Rechacé el acomodo: ${count(n, 'problema', 'problemas')}${names.length ? ` (${joinList(names)})` : ''}.`
    }
    case 'fix': {
      const fixed = num(d, 'fixed')
      const remaining = num(d, 'remaining') ?? 0
      if (fixed === null) return 'Corregí lo que marcó el Revisor.'
      const left = remaining === 0 ? '' : remaining === 1 ? ' Queda 1 problema.' : ` Quedan ${remaining} problemas.`
      if (fixed === 0) return `Reacomodé las piezas.${left}`
      return `Corregí ${count(fixed, 'problema', 'problemas')}.${left}`
    }
    case 'image':
      return 'Revisé cómo se ve la escena.'
    case 'done':
      return objects === null ? 'Tu escena está lista.' : `Tu escena está lista: ${count(objects, 'objeto', 'objetos')}.`
    case 'error':
      return 'No pudimos terminar esta versión.'
    default:
      return 'Trabajé en la escena.'
  }
}

/** One progress line, e.g. "· Constructor: Armé la escena con 24 objetos." */
export function progressLine(e: SceneEvent): string {
  return `· ${AGENT_NAMES[e.agent] ?? 'Planificador'}: ${sentence(e)}`
}
