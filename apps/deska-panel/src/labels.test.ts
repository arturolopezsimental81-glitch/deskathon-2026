import { describe, expect, it } from 'vitest'
import { isLang, labelsFor, langFromLocale } from './labels.ts'

describe('panel language', () => {
  it('RF-UX-12 takes the default from the locale: English only for English, Spanish otherwise', () => {
    expect(langFromLocale('es-MX')).toBe('es')
    expect(langFromLocale('en-US')).toBe('en')
    expect(langFromLocale('EN')).toBe('en')
    expect(langFromLocale('fr-FR')).toBe('es')
    expect(langFromLocale(undefined)).toBe('es')
  })

  it('RF-UX-12 only accepts es or en from storage', () => {
    expect(isLang('es')).toBe(true)
    expect(isLang('en')).toBe(true)
    expect(isLang('fr')).toBe(false)
    expect(isLang(null)).toBe(false)
  })

  it('RF-UX-12 Spanish and English have the same texts, and the switch names the other language', () => {
    expect(Object.keys(labelsFor('en')).sort()).toEqual(Object.keys(labelsFor('es')).sort())
    expect(labelsFor('es').switchTo).toBe('EN')
    expect(labelsFor('en').switchTo).toBe('ES')
    expect(labelsFor('es').copy).toBe('Copiar enlace')
  })
})
