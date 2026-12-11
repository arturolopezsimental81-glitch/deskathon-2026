import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { LangProvider, messages, translate, type MessageKey } from '../../lib/i18n.ts'
import { Landing } from '../Landing.tsx'
import { AskBox } from './AskBox.tsx'
import { SHOW_DESKA_BAND } from './DeskaBand.tsx'
import { EXAMPLES, TYPE_MS, typedText } from './examples.ts'
import {
  AR_URL,
  formatOrbit,
  formatTarget,
  nearestTheta,
  nextTourIndex,
  orbitLimits,
  SCENE_KEYS,
  SCENES,
  SHARE_URL,
  TABLE,
  tableCamera,
  tableSize,
  VIEW_KEYS,
} from './scenes.ts'

const PUBLIC_STORAGE = 'https://xkeamfdagjgrgihvumrt.supabase.co/storage/v1/object/public/scenes/'
const tEs = (key: MessageKey, vars?: Record<string, string | number>) => translate('es', key, vars)

describe('landing scenes', () => {
  it('RF-FE-01 the three examples are real scenes served from public storage, the temple with its AR file', () => {
    expect(SCENE_KEYS).toEqual(['templo', 'castillo', 'museo'])
    for (const key of SCENE_KEYS) {
      expect(SCENES[key].webGlb.startsWith(PUBLIC_STORAGE), key).toBe(true)
      expect(SCENES[key].webGlb.endsWith('/v1/web.glb'), key).toBe(true)
      expect(SCENES[key].poster).toBe(`/landing/poster-${key}.png`)
    }
    expect(TABLE.arGlb).toBe(`${PUBLIC_STORAGE}0c6c8112-8987-474b-948a-eb173f0af222/v1/ar.glb`)
    expect(SCENES.templo.slug).toBe('pffxi2w8')
    expect(AR_URL).toBe('https://zene.pluver.com/ar/pffxi2w8')
    expect(SHARE_URL).toBe('https://zene.pluver.com/s/pffxi2w8')
  })

  it('RF-FE-01 every view and tour stop stays inside the camera limits: never under the floor nor inside the model', () => {
    for (const key of SCENE_KEYS) {
      const { limits, views, tour } = SCENES[key]
      for (const p of [...VIEW_KEYS.map((v) => views[v]), ...tour]) {
        expect(p.orbit[1]).toBeGreaterThanOrEqual(limits.phiMin)
        expect(p.orbit[1]).toBeLessThanOrEqual(limits.phiMax)
        expect(p.orbit[2]).toBeGreaterThanOrEqual(limits.rmin)
        expect(p.orbit[2]).toBeLessThanOrEqual(limits.rmax)
      }
    }
    expect(orbitLimits(SCENES.templo.limits)).toEqual({ min: 'auto 8deg 12.1m', max: 'auto 86deg 50.3m' })
    expect(formatOrbit([-30, 60, 40.2])).toBe('-30deg 60deg 40.2m')
    expect(formatTarget([10.05, 3.5, 12.52])).toBe('10.05m 3.5m 12.52m')
  })

  it('RF-FE-01 only the temple has the 4-stop tour and the labels, each named in Spanish and English', () => {
    expect(SCENES.templo.tour.map((s) => s.id)).toEqual(['entrance', 'plaza', 'stairs', 'top'])
    expect(SCENES.templo.tags.map((s) => s.id)).toEqual(['pyramid', 'altar', 'stela'])
    // The Revisor rejected nothing in pffxi2w8, so no label may claim a correction.
    expect(SCENES.templo.tags.filter((s) => s.corrected)).toEqual([])
    expect(SCENES.castillo.tour).toHaveLength(0)
    expect(SCENES.museo.tags).toHaveLength(0)
    for (const lang of ['es', 'en'] as const) {
      for (const stop of SCENES.templo.tour) {
        expect(translate(lang, `landing.tour.${stop.id}.name`).length).toBeGreaterThan(0)
        expect(translate(lang, `landing.tour.${stop.id}.text`).length).toBeGreaterThan(0)
      }
      for (const key of SCENE_KEYS) expect(translate(lang, `landing.scene.${key}.alt`).length).toBeGreaterThan(20)
    }
  })

  it('RF-FE-01 the tour walks its stops in order and ends; the camera takes the short way round', () => {
    const total = SCENES.templo.tour.length
    expect([0, 1, 2].map((i) => nextTourIndex(i, total))).toEqual([1, 2, 3])
    expect(nextTourIndex(3, total)).toBeNull()
    expect(nearestTheta(-30, 0)).toBe(-30)
    expect(nearestTheta(-30, 350)).toBe(330)
    expect(nearestTheta(35, -340)).toBe(-325)
    expect(translate('es', 'landing.tour.chip', { n: 2, total, name: 'Plaza' })).toBe('2 / 4 · Plaza')
  })

  it('RF-FE-03 the table size scales the camera the other way and reports the size in centimeters', () => {
    expect(tableCamera(100)).toEqual({ radius: 1.36, target: [0, 0.3, 0] })
    expect(tableCamera(50).radius).toBe(2.72)
    expect(tableCamera(150).target[1]).toBe(0.2)
    expect(tableSize(100)).toEqual({ w: 48, d: 48 })
    expect(tableSize(150)).toEqual({ w: 72, d: 72 })
    expect(tEs('landing.table.sizeValue', { pct: 50, ...tableSize(50) })).toBe('50 % · 24 × 24 cm')
  })
})

describe('landing examples', () => {
  it('RF-UX-04 each example carries the sentence that made its scene, in both languages', () => {
    expect(EXAMPLES.map((e) => e.scene)).toEqual(['templo', 'castillo', 'museo'])
    expect(EXAMPLES.map((e) => tEs(e.labelKey))).toEqual(['Templo maya escalonado', 'Castillo con patio y fuente', 'Sala de museo'])
    for (const e of EXAMPLES) {
      expect(messages.en[e.promptKey]).not.toBe(messages.es[e.promptKey])
      expect(translate('en', e.altKey).length).toBeGreaterThan(10)
    }
  })

  it('RF-UX-04 typing an example shows at least one letter and ends on the whole sentence', () => {
    const full = tEs('landing.example.castle.prompt')
    expect(typedText(full, 0)).toBe('U')
    expect(typedText(full, 0.5).length).toBe(Math.round(full.length / 2))
    expect(typedText(full, 1)).toBe(full)
    expect(typedText(full, 2)).toBe(full)
    expect(TYPE_MS).toBe(480)
  })

  it('RF-UX-04 the example chips are plain buttons: they fill the box and cannot send the form', () => {
    const html = renderToStaticMarkup(
      <AskBox t={tEs} value="" onChange={() => {}} onSubmit={() => {}} dictating={false} withExamples onExample={() => {}} />,
    )
    expect(html.match(/type="submit"/g)).toHaveLength(1)
    for (const e of EXAMPLES) expect(html).toContain(tEs(e.labelKey))
    expect(html.match(/aria-pressed="false"/g)?.length).toBe(EXAMPLES.length)
    const chosen = renderToStaticMarkup(
      <AskBox t={tEs} value={tEs('landing.example.museum.prompt')} onChange={() => {}} onSubmit={() => {}} dictating={false} withExamples />,
    )
    expect(chosen.match(/aria-pressed="true"/g)).toHaveLength(1)
  })
})

describe('landing page', () => {
  const render = (lang: 'es' | 'en') => {
    const navigate = vi.fn()
    const html = renderToStaticMarkup(
      <LangProvider initial={lang}>
        <Landing navigate={navigate} dark onToggleTheme={() => {}} buildId="abc123" />
      </LangProvider>,
    )
    return { html, navigate }
  }

  it('RF-FE-01 RF-UX-01 one goal: every green button is «Crear escena» (hero and close), it opens the creator and works empty', () => {
    const { html, navigate } = render('es')
    const green = html.match(/<button[^>]*class="[^"]*bg-primary [^"]*"[^>]*>/g) ?? []
    expect(green).toHaveLength(2)
    for (const b of green) {
      expect(b).toContain('aria-label="Crear escena: abre el creador con lo que escribiste"')
      expect(b).not.toMatch(/ disabled=""/)
    }
    expect(html).toContain('>Crear escena</span>')
    expect(navigate).not.toHaveBeenCalled()
    expect(html.match(/<h1/g)).toHaveLength(1)
  })

  it('RF-UX-11 no hex colors and no shadows in the landing markup', () => {
    const { html } = render('es')
    expect(html).not.toMatch(/#[0-9a-fA-F]{3,8}\b(?![^<]*<\/(?:script|style))/)
    expect(html).not.toMatch(/shadow-(sm|md|lg|xl|2xl)/)
  })

  it('RF-UX-12 the landing speaks Spanish and English, with the real links and the footer', () => {
    const es = render('es').html
    expect(es).toContain('describe un lugar.')
    expect(es).toContain('Lo revisan antes de dártelo')
    expect(es).toContain('Ponlo en tu mesa')
    expect(es).toContain('Claudepeteros Inc. · Deskathon 2026')
    expect(es).toContain(AR_URL)
    const en = render('en').html
    expect(en).toContain('describe a place.')
    expect(en).toContain('Put it on your table')
    expect(en).not.toContain('Ponlo en tu mesa')
  })

  it('RF-UX-04 the creator has its own way in: a secondary button in the header and a link under the hero box', () => {
    const es = render('es').html
    const links = es.match(/<a href="\/crear"[^>]*>/g) ?? []
    expect(links).toHaveLength(2)
    // The header button: short label on phones, whole label from 640 px, always named in full.
    expect(links[0]).toContain('aria-label="Abrir el creador"')
    expect(es).toContain('<span class="sm:hidden">Crear</span><span class="hidden sm:inline">Abrir el creador</span>')
    expect(es).toContain('>Ve directo al creador')
    expect(links[0]).toContain('bg-secondary')
    expect(links[0]).not.toContain('bg-primary')
    expect(es).toContain('¿Ya sabes qué lugar quieres?')
    const en = render('en').html
    expect(en).toContain('>Open the creator')
    expect(en).toContain('>Go straight to the creator')
  })

  it('RF-FE-01 the Deska band stays off until the panel is confirmed inside Deska', () => {
    expect(SHOW_DESKA_BAND).toBe(false)
    expect(render('es').html).not.toContain('También vive en Deska')
  })
})
