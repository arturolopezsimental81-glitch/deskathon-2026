// The three examples are the real scenes «Ver en 3D» opens, with the sentence that created each one.

import type { MessageKey } from '../../lib/i18n.ts'
import { SCENES, type SceneKey } from './scenes.ts'

export interface Example {
  id: 'maya' | 'castle' | 'museum'
  scene: SceneKey
  labelKey: MessageKey
  promptKey: MessageKey
  altKey: MessageKey
  thumb: string
}

const example = (id: Example['id'], scene: SceneKey): Example => ({
  id,
  scene,
  labelKey: `landing.example.${id}.label`,
  promptKey: `landing.example.${id}.prompt`,
  altKey: `landing.example.${id}.alt`,
  thumb: SCENES[scene].thumb,
})

export const EXAMPLES: readonly Example[] = [example('maya', 'templo'), example('castle', 'castillo'), example('museum', 'museo')]

/** Duration of the short typing of an example into the box. Linear on purpose: it reads as typing. */
export const TYPE_MS = 480
/** Longest wait for the smooth scroll to end before typing starts. */
export const SCROLL_WAIT_MS = 900

/** The text shown after `progress` (0 to 1) of the typing: at least one character, the whole text at 1. */
export function typedText(full: string, progress: number): string {
  const p = Math.min(Math.max(progress, 0), 1)
  return full.slice(0, Math.max(1, Math.round(full.length * p)))
}
