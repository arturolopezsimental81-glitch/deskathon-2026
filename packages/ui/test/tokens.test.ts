import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { contrast, parseHex } from '../src/contrast.ts'
import { COLORS, TEXT_PAIRS, UI_PAIRS, type Theme } from '../src/tokens.ts'

const AA_TEXT = 4.5
const AA_UI = 3
const THEMES: Theme[] = ['light', 'dark']

const ratio = (fg: keyof typeof COLORS, bg: keyof typeof COLORS, theme: Theme) =>
  contrast(parseHex(COLORS[fg][theme]), parseHex(COLORS[bg][theme]))

describe('RNF-UX-01 design tokens v1.0', () => {
  for (const theme of THEMES) {
    for (const [fg, bg] of TEXT_PAIRS) {
      it(`RNF-UX-01 text ${fg} on ${bg} reaches 4.5:1 in ${theme}`, () => {
        expect(ratio(fg, bg, theme)).toBeGreaterThanOrEqual(AA_TEXT)
      })
    }
    for (const [fg, bg] of UI_PAIRS) {
      it(`RNF-UX-01 control ${fg} on ${bg} reaches 3:1 in ${theme}`, () => {
        expect(ratio(fg, bg, theme)).toBeGreaterThanOrEqual(AA_UI)
      })
    }
  }

  it('RF-UX-11 globals.css declares every token with the same value as tokens.ts', () => {
    const css = readFileSync(new URL('../src/globals.css', import.meta.url), 'utf8').toLowerCase()
    for (const [name, value] of Object.entries(COLORS)) {
      expect(css).toContain(`--${name}: ${value.light.toLowerCase()};`)
      expect(css).toContain(`--${name}: ${value.dark.toLowerCase()};`)
    }
  })

  it('RF-UX-11 globals.css declares the motion tokens: 220 ms in, 150 ms out and the same curve as ease-zene', () => {
    const css = readFileSync(new URL('../src/globals.css', import.meta.url), 'utf8')
    expect(css).toContain('--duration-in: 220ms;')
    expect(css).toContain('--duration-out: 150ms;')
    const curve = /--ease-zene: (cubic-bezier\([^)]*\));/.exec(css)?.[1]
    expect(curve).toBeDefined()
    expect(css).toContain(`--ease-out: ${curve};`)
  })
})
