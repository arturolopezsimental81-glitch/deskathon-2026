// Zene design tokens, from the team's identity guide (tokens.json, 2026-12-10).
// Single source of truth for globals.css (checked by tokens.test.ts) and for the contrast test.

export type Theme = 'light' | 'dark'

export const COLORS = {
  bg: { light: '#F6EFE4', dark: '#2A1A12' },
  surface: { light: '#FBF8F2', dark: '#3A251A' },
  border: { light: '#EBDCC3', dark: '#4A2F20' },
  ink: { light: '#1F2321', dark: '#F3ECE2' },
  'ink-muted': { light: '#5A5F5B', dark: '#C7B8A6' },
  action: { light: '#1F7A66', dark: '#4E9A80' },
  'on-action': { light: '#FFFFFF', dark: '#2A1A12' },
  link: { light: '#1C735F', dark: '#7FB8A0' },
  success: { light: '#1F7A66', dark: '#7FB8A0' },
  warning: { light: '#A15C07', dark: '#E3A54F' },
  danger: { light: '#B42318', dark: '#F2907E' },
  neutral: { light: '#5A5F5B', dark: '#C7B8A6' },
  'tag-bg': { light: '#EBDCC3', dark: '#4A2F20' },
  'tag-ink': { light: '#1F2321', dark: '#E3CDA8' },
  'on-wood': { light: '#FBF8F2', dark: '#FBF8F2' },
  'on-wood-muted': { light: '#EADFCF', dark: '#EADFCF' },
  'wood-fallback': { light: '#8A4E1C', dark: '#4A2A16' },
  'logo-1': { light: '#2F8F7A', dark: '#4E9A80' },
  'logo-2': { light: '#1E6B5A', dark: '#346F5B' },
  'logo-3': { light: '#6FBFA9', dark: '#7FB8A0' },
  'sky-top': { light: '#CFE3EE', dark: '#9FC0D3' },
  'sky-bottom': { light: '#EAF2F6', dark: '#C9DCE6' },
} as const satisfies Record<string, Record<Theme, string>>

export type ColorToken = keyof typeof COLORS

/** Black scrim over the wood, as alpha. Mandatory in light when text sits on wood. */
export const WOOD_SCRIM_ALPHA: Record<Theme, number> = { light: 0.35, dark: 0 }

/** Text and background pairs that must reach WCAG AA (4.5:1) in both themes. */
export const TEXT_PAIRS: ReadonlyArray<readonly [ColorToken, ColorToken | 'wood']> = [
  ['ink', 'bg'],
  ['ink', 'surface'],
  ['ink-muted', 'bg'],
  ['ink-muted', 'surface'],
  ['on-action', 'action'],
  ['link', 'bg'],
  ['link', 'surface'],
  ['success', 'surface'],
  ['warning', 'surface'],
  ['danger', 'surface'],
  ['neutral', 'surface'],
  ['tag-ink', 'tag-bg'],
  ['on-wood', 'wood'],
  ['on-wood-muted', 'wood'],
]
