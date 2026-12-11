// The texts the web passes to @zene/ui components (RF-UX-12). @zene/ui stays without i18n: its
// defaults are Spanish for the Deska panel, and the web overrides them in the page's language.

import type { AgentTimelineLabels, GenerationLabels, PromptBoxLabels, ShareCardLabels } from '@zene/ui'
import type { Lang, Translate } from './i18n.ts'
import { agentLabels } from './timeline.ts'

export const promptLabels = (t: Translate): PromptBoxLabels => ({
  dictate: t('prompt.dictate'),
  stopDictation: t('prompt.stopDictation'),
  sending: t('prompt.sending'),
})

export const timelineLabels = (t: Translate, lang: Lang): AgentTimelineLabels => ({
  list: t('timeline.label'),
  rejected: t('timeline.rejected'),
  corrected: t('timeline.corrected'),
  agents: agentLabels(lang),
})

export const progressLabels = (t: Translate): GenerationLabels => ({
  steps: [t('progress.steps.request'), t('progress.steps.plan'), t('progress.steps.models'), t('progress.steps.review'), t('progress.steps.ready')],
  progress: (step, total, name) => t('progress.step', { step, total, name }),
  list: t('progress.list'),
})

export const shareLabels = (t: Translate): ShareCardLabels => ({
  title: t('share.title'),
  anyone: t('share.anyone'),
  link: t('share.link'),
  copy: t('share.copy'),
  copied: t('share.copied'),
  linkCopied: t('share.linkCopied'),
  qr: (url) => t('share.qr', { url }),
  scan: t('share.scan'),
  scanHint: t('share.scanHint'),
  walk: t('share.walk'),
  viewAr: t('share.viewAr'),
  noAr: t('share.noAr'),
  export: t('share.export'),
  exporting: t('share.exporting'),
})
