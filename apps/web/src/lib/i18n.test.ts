import { describe, expect, it } from 'vitest'
import type { SceneEvent } from './api.ts'
import { apiErrorText, detectLang, messages, translate } from './i18n.ts'
import { agentLabels, formatTime, toTimelineSteps } from './timeline.ts'
import { progressLabels, promptLabels, shareLabels, timelineLabels } from './ui-labels.ts'
import { AGENT_TIMELINE_LABELS, GENERATION_LABELS, PROMPT_BOX_LABELS, SHARE_CARD_LABELS } from '@zene/ui'

const ev = (id: number, agent: string, kind: string, data?: Record<string, unknown>): SceneEvent => ({ id, ts: '2026-12-10T20:41:00Z', agent, kind, message: 'internal', data })

describe('i18n', () => {
  it('RF-UX-12 detectLang: a saved choice wins, then the first Spanish or English browser language, else English', () => {
    expect(detectLang(['es-MX'], null)).toBe('es')
    expect(detectLang(['fr-FR', 'en-US'], null)).toBe('en')
    expect(detectLang(['fr-FR'], null)).toBe('en')
    expect(detectLang([], null)).toBe('en')
    expect(detectLang(['fr-FR', 'es-419', 'en-US'], null)).toBe('es')
    expect(detectLang(['ES'], null)).toBe('es')
    expect(detectLang(['es-MX'], 'en')).toBe('en')
    expect(detectLang(['en-US'], 'es')).toBe('es')
    // A broken saved value is ignored.
    expect(detectLang(['es-MX'], 'de')).toBe('es')
    // "estonian"-like tags that only share letters do not count.
    expect(detectLang(['et-EE', 'eus'], null)).toBe('en')
  })

  it('RF-UX-12 Spanish and English have the same keys and the same plural shape', () => {
    expect(Object.keys(messages.en).sort()).toEqual(Object.keys(messages.es).sort())
    for (const key of Object.keys(messages.es) as (keyof typeof messages.es)[]) {
      expect(typeof messages.en[key], key).toBe(typeof messages.es[key])
      expect(String(messages.en[key]).trim().length, key).toBeGreaterThan(0)
    }
  })

  it('RF-UX-12 translate interpolates variables and picks one or other by count', () => {
    expect(translate('es', 'timeline.fix', { count: 1 })).toBe('Corregí 1 problema.')
    expect(translate('es', 'timeline.fix', { count: 3 })).toBe('Corregí 3 problemas.')
    expect(translate('en', 'timeline.fix', { count: 1 })).toBe('Fixed 1 issue.')
    expect(translate('en', 'timeline.fix', { count: 0 })).toBe('Fixed 0 issues.')
    expect(translate('en', 'editor.version', { version: 4 })).toBe('Version 4')
  })

  it('RF-UX-12 the agents get their name in each language', () => {
    expect(agentLabels('es')).toEqual({ Planificador: 'Planificador', Buscador: 'Buscador', Constructor: 'Constructor', Revisor: 'Revisor' })
    expect(agentLabels('en')).toEqual({ Planificador: 'Planner', Buscador: 'Finder', Constructor: 'Builder', Revisor: 'Reviewer' })
  })

  it('RF-UX-12 RF-UX-02 the timeline speaks English with singular and plural', () => {
    const run = [
      ev(1, 'planner', 'plan', { objects: 28 }),
      ev(2, 'placer', 'plan', { step: 'search', assets: 14, missing: ['a'] }),
      ev(3, 'reviewer', 'reject', { issues: [{ type: 'floating' }, { type: 'overlap' }] }),
      ev(4, 'validator', 'fix', { fixed: 1, remaining: 0 }),
      ev(5, 'validator', 'fix', { fixed: 0, remaining: 3 }),
      ev(6, 'validator', 'fix', { fixed: 0, remaining: 1 }),
      ev(7, 'validator', 'fix', { fixed: 4, remaining: 2 }),
      ev(8, 'reviewer', 'plan', { step: 'check', objects: 1, issues: 1, stopped: 'cost' }),
      ev(9, 'reviewer', 'plan', { step: 'check', objects: 28, issues: 0 }),
      ev(10, 'validator', 'plan', { step: 'build', objects: 1, missing: 2 }),
      ev(11, 'reviewer', 'done', { objects: 1 }),
      ev(12, 'reviewer', 'reject', { issues: 1, types: ['blocks_entrance'] }),
    ]
    expect(toTimelineSteps(run, 'en').map((s) => s.message)).toEqual([
      'Planned the scene with 28 objects.',
      'Looked up 14 pieces in the catalog. 1 is missing and will show as a box.',
      'Rejected the layout: 2 issues (floating objects and overlapping objects).',
      'Fixed 1 issue.',
      'Rearranged the pieces. 3 issues left.',
      'Rearranged the pieces. 1 issue left.',
      'Fixed 4 issues. 2 left.',
      'Checked 1 object: 1 issue left unresolved. Stopped at the cost limit.',
      'Checked 28 objects, no issues.',
      'Built the scene with 1 object. 2 came out as boxes.',
      'Your scene is ready: 1 object.',
      'Rejected the layout: 1 issue (a blocked entrance).',
    ])
    const bare = toTimelineSteps([ev(1, 'planner', 'plan'), ev(2, 'reviewer', 'reject'), ev(3, 'validator', 'fix'), ev(4, 'x', 'error'), ev(5, 'x', 'other')], 'en')
    expect(bare.map((s) => s.message)).toEqual([
      'Planned the scene and chose the pieces.',
      'Found a problem in the layout and sent it to be fixed.',
      'Fixed what the Reviewer flagged.',
      "We couldn't finish this version.",
      'Worked on the scene.',
    ])
  })

  it('RF-UX-12 RF-UX-02 the Spanish timeline keeps its singular and plural', () => {
    const steps = toTimelineSteps(
      [
        ev(1, 'planner', 'plan', { objects: 1 }),
        ev(2, 'placer', 'plan', { step: 'search', assets: 1, missing: 2 }),
        ev(3, 'validator', 'fix', { fixed: 0, remaining: 1 }),
        ev(4, 'validator', 'plan', { step: 'build', objects: 3, missing: 1 }),
        ev(5, 'reviewer', 'reject', { issues: 1, types: ['blocks_entrance', 'unknown_asset', 'out_of_bounds'] }),
      ],
      'es',
    )
    expect(steps.map((s) => s.message)).toEqual([
      'Planeé la escena con 1 objeto.',
      'Busqué 1 pieza en el catálogo. 2 no están y saldrán como caja.',
      'Reacomodé las piezas. Queda 1 problema.',
      'Armé la escena con 3 objetos. 1 salió como caja.',
      'Rechacé el acomodo: 1 problema (la entrada bloqueada, piezas que no están en el catálogo y objetos fuera del terreno).',
    ])
  })

  it('RF-UX-12 the Spanish labels the web passes to @zene/ui are the same as its defaults (Deska panel)', () => {
    const t = (key: Parameters<typeof translate>[1], vars?: Parameters<typeof translate>[2]) => translate('es', key, vars)
    const strip = <T extends object>(o: T) => JSON.parse(JSON.stringify(o)) as unknown
    expect(strip(shareLabels(t))).toEqual(strip(SHARE_CARD_LABELS))
    expect(shareLabels(t).qr('u')).toBe(SHARE_CARD_LABELS.qr('u'))
    expect(promptLabels(t)).toEqual(PROMPT_BOX_LABELS)
    expect(timelineLabels(t, 'es')).toEqual(AGENT_TIMELINE_LABELS)
    expect(progressLabels(t).steps).toEqual([...GENERATION_LABELS.steps])
    expect(progressLabels(t).progress(2, 5, 'Plan')).toBe(GENERATION_LABELS.progress(2, 5, 'Plan'))
    expect(progressLabels(t).list).toBe(GENERATION_LABELS.list)
    expect(translate('en', 'share.copy')).toBe('Copy link')
  })

  it('RF-UX-12 the timeline time follows the language with Intl.DateTimeFormat', () => {
    const iso = '2026-12-10T20:41:00Z'
    expect(formatTime(iso, 'es')).toBe(new Intl.DateTimeFormat('es', { hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(iso)))
    expect(formatTime(iso, 'en')).toBe(new Intl.DateTimeFormat('en', { hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(iso)))
    expect(formatTime('not a date', 'en')).toBe('')
  })

  it('RF-UX-12 API errors are translated by code; Spanish keeps the API message and unknown codes show it as is', () => {
    const codes = ['busy', 'not_found', 'invalid_key', 'not_ready', 'rate_limited', 'invalid_request', 'too_large', 'unavailable', 'internal', 'stale_version', 'invalid_image', 'network']
    for (const error of codes) {
      const text = apiErrorText('en', { error, message: 'Mensaje en español.' })
      expect(text, error).not.toBe('Mensaje en español.')
      expect(text, error).toMatch(/^[A-Z]/)
    }
    expect(apiErrorText('en', { error: 'busy', message: 'x' })).toBe('Wait for this version to finish before asking for another change.')
    expect(apiErrorText('es', { error: 'busy', message: 'Espera a que termine esta versión para pedir otro cambio.' })).toBe('Espera a que termine esta versión para pedir otro cambio.')
    expect(apiErrorText('es', { error: 'network', message: 'cualquier cosa' })).toBe(translate('es', 'error.network'))
    expect(apiErrorText('en', { error: 'teapot', message: 'Soy una tetera.' })).toBe('Soy una tetera.')
    // A body without a message gets the client's network fallback, which is translated too.
    expect(apiErrorText('en', { error: 'unknown', message: translate('es', 'error.network') })).toBe(translate('en', 'error.network'))
  })
})
