import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { contrast, darken, parseHex } from '../src/contrast.ts'
import { COLORS, TEXT_PAIRS, WOOD_SCRIM_ALPHA, type Theme } from '../src/tokens.ts'

const AA = 4.5
const THEMES: Theme[] = ['light', 'dark']

function background(token: string, theme: Theme): [number, number, number] {
  if (token === 'wood') return darken(parseHex(COLORS['wood-fallback'][theme]), WOOD_SCRIM_ALPHA[theme])
  return parseHex(COLORS[token as keyof typeof COLORS][theme])
}

describe('RNF-UX-01 design tokens', () => {
  for (const theme of THEMES) {
    for (const [fg, bg] of TEXT_PAIRS) {
      it(`RNF-UX-01 ${fg} on ${bg} reaches AA in ${theme}`, () => {
        const ratio = contrast(parseHex(COLORS[fg][theme]), background(bg, theme))
        expect(ratio).toBeGreaterThanOrEqual(AA)
      })
    }
  }

  it('RF-UX-11 globals.css declares every token with the same value as tokens.ts', () => {
    const css = readFileSync(new URL('../src/globals.css', import.meta.url), 'utf8').toLowerCase()
    for (const [name, value] of Object.entries(COLORS)) {
      expect(css).toContain(`--zene-${name}: ${value.light.toLowerCase()};`)
      expect(css).toContain(`--zene-${name}: ${value.dark.toLowerCase()};`)
    }
  })
})
