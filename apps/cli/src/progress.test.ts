import { describe, expect, it } from 'vitest'
import type { SceneEvent } from './api.ts'
import { progressLine } from './progress.ts'

const ev = (agent: string, kind: string, message: string, data?: Record<string, unknown>): SceneEvent => ({ id: 1, agent, kind, message, data })

describe('progressLine', () => {
  it('RF-05 the step that builds the .glb files is signed by the Constructor, not the Revisor', () => {
    const line = progressLine(ev('validator', 'plan', 'Built 3 .glb files with 24 object(s)', { step: 'build', objects: 24, files: 3, missing: [] }))
    expect(line).toBe('· Constructor: Armé la escena con 24 objetos.')
  })

  it('RF-05 a normal run reads in Spanish from start to end and never shows the internal English note', () => {
    const run = [
      ev('planner', 'plan', 'Planned 24 object(s)', { objects: 24 }),
      ev('placer', 'plan', 'Matched 11 of 12 asset(s) with the catalog', { step: 'search', assets: 12, missing: ['kenney/x'] }),
      ev('reviewer', 'reject', '2 issue(s) in round 1', { issues: [{ type: 'overlap' }, { type: 'floating' }] }),
      ev('validator', 'fix', 'Fixed 2 of 2 issue(s)', { fixed: 2, remaining: 0 }),
      ev('reviewer', 'plan', 'Checked 24 object(s), no issues', { step: 'check', objects: 24, issues: 0 }),
      ev('validator', 'plan', 'Built 3 .glb files with 24 object(s)', { step: 'build', objects: 24, missing: ['kenney/x'] }),
      ev('reviewer', 'done', 'Version 1 is ready', { version: 1, objects: 24 }),
      ev('meshy', 'plan', 'Meshy requested', { step: 'sculpt', status: 'requested', label: 'Chac Mool' }),
    ].map(progressLine)
    expect(run).toEqual([
      '· Planificador: Planeé la escena con 24 objetos.',
      '· Buscador: Busqué 12 piezas en el catálogo. 1 no está y saldrá como caja.',
      '· Revisor: Rechacé el acomodo: 2 problemas (piezas encimadas y piezas flotando).',
      '· Constructor: Corregí 2 problemas.',
      '· Revisor: Revisé 24 objetos, sin problemas.',
      '· Constructor: Armé la escena con 24 objetos. 1 salió como caja.',
      '· Revisor: Tu escena está lista: 24 objetos.',
      '· Constructor: Pedí a Meshy la pieza que falta: Chac Mool. Mientras se hace, sale como caja.',
    ])
    for (const line of run) expect(line).not.toMatch(/\b(Built|Planned|Matched|Checked|Fixed|issue|object\(s\)|ready)\b/)
  })

  it('RF-05 an event without data (older API) still gives a Spanish sentence', () => {
    expect(progressLine(ev('validator', 'plan', 'Built 3 .glb files with 5 object(s)'))).toBe('· Constructor: Planeé la escena y elegí las piezas.')
    expect(progressLine(ev('someone', 'other', 'x'))).toBe('· Planificador: Trabajé en la escena.')
  })
})
