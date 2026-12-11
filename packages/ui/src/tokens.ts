// Zene design tokens, design system v1.0 (team PDF "zene — Sistema de diseño", 2026-12-10).
// shadcn/ui variable names. Dark is the default theme (<html class="dark">).
// Single source of truth for globals.css (checked by test/tokens.test.ts) and for the contrast test.

export type Theme = 'light' | 'dark'

export const COLORS = {
  background: { light: '#F4EEE5', dark: '#0D0B09' },
  foreground: { light: '#14100C', dark: '#FCFAF7' },
  card: { light: '#FFFCF7', dark: '#1F1B18' },
  'card-foreground': { light: '#14100C', dark: '#FCFAF7' },
  popover: { light: '#FFFCF7', dark: '#1F1B18' },
  'popover-foreground': { light: '#14100C', dark: '#FCFAF7' },
  primary: { light: '#1E6B5A', dark: '#4E9A80' },
  'primary-foreground': { light: '#FFFFFF', dark: '#0D0B09' },
  secondary: { light: '#EAE2D6', dark: '#2D2824' },
  'secondary-foreground': { light: '#241C15', dark: '#FCFAF7' },
  muted: { light: '#EAE2D6', dark: '#2D2824' },
  'muted-foreground': { light: '#4B4036', dark: '#CCC5BD' },
  accent: { light: '#EAE2D6', dark: '#2D2824' },
  'accent-foreground': { light: '#241C15', dark: '#FCFAF7' },
  destructive: { light: '#C8000E', dark: '#FF6467' },
  'destructive-foreground': { light: '#FFFFFF', dark: '#0D0B09' },
  border: { light: '#D9CEBF', dark: '#36302B' },
  input: { light: '#B5A796', dark: '#5A5048' },
  /** Zene AA extension: border of interactive fields, 3:1 against background and card. */
  'input-strong': { light: '#867868', dark: '#7A6E63' },
  ring: { light: '#2B8572', dark: '#7FB8A0' },
  /** Neutral warm stage behind the 3D scene: the scene brings the color. */
  stage: { light: '#E6DED2', dark: '#191613' },
  'stage-light': { light: '#F2ECE3', dark: '#2A2420' },
  'logo-1': { light: '#2F8F7A', dark: '#4E9A80' },
  'logo-2': { light: '#1E6B5A', dark: '#346F5B' },
  'logo-3': { light: '#6FBFA9', dark: '#7FB8A0' },
} as const satisfies Record<string, Record<Theme, string>>

export type ColorToken = keyof typeof COLORS

/** Text over background pairs that must reach WCAG AA (4.5:1) in both themes. */
export const TEXT_PAIRS: ReadonlyArray<readonly [ColorToken, ColorToken]> = [
  ['foreground', 'background'],
  ['card-foreground', 'card'],
  ['popover-foreground', 'popover'],
  ['muted-foreground', 'background'],
  ['muted-foreground', 'card'],
  ['muted-foreground', 'secondary'],
  ['primary', 'background'],
  ['primary', 'card'],
  ['primary-foreground', 'primary'],
  ['secondary-foreground', 'secondary'],
  ['accent-foreground', 'accent'],
  ['destructive', 'background'],
  ['destructive', 'card'],
  ['destructive-foreground', 'destructive'],
]

/** Non-text pairs that must reach 3:1 (WCAG 1.4.11): field borders and the focus ring. */
export const UI_PAIRS: ReadonlyArray<readonly [ColorToken, ColorToken]> = [
  ['input-strong', 'background'],
  ['input-strong', 'card'],
  ['input-strong', 'stage'],
  ['input-strong', 'stage-light'],
  ['ring', 'background'],
  ['ring', 'card'],
  ['ring', 'stage'],
  ['ring', 'stage-light'],
  ['primary', 'secondary'],
]
