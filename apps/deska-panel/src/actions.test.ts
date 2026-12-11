import { describe, expect, it } from 'vitest'
import { ACTIONS, panelManifest } from './actions.ts'

// Deska's limits for agent schemas (https://deska.dev/docs/panel-mcp).
const TYPES = new Set(['object', 'string', 'number', 'integer', 'boolean', 'array'])
const KEYWORDS = new Set(['type', 'properties', 'required', 'items', 'maxLength', 'maxItems', 'minimum', 'maximum', 'enum', 'description', 'format'])

function check(node: Record<string, unknown>, path: string, depth: number, errors: string[]) {
  if (depth > 4) errors.push(`${path}: deeper than 4`)
  for (const k of Object.keys(node)) if (!KEYWORDS.has(k)) errors.push(`${path}: keyword ${k}`)
  if (!TYPES.has(node['type'] as string)) errors.push(`${path}: type ${String(node['type'])}`)
  if (typeof node['description'] === 'string' && node['description'].length > 200) errors.push(`${path}: description over 200`)
  // Deska asks for maxLength on every string, enums included.
  if (node['type'] === 'string') {
    const max = node['maxLength']
    if (typeof max !== 'number' || max < 1 || max > 4000) errors.push(`${path}: string needs maxLength 1..4000`)
  }
  if (Array.isArray(node['enum'])) {
    const values = node['enum'] as unknown[]
    if (values.length < 1 || values.length > 50 || values.some((v) => typeof v !== 'string' || v.length < 1 || v.length > 64)) errors.push(`${path}: bad enum`)
  }
  if (node['type'] === 'array') {
    const max = node['maxItems']
    if (typeof max !== 'number' || max < 1 || max > 100) errors.push(`${path}: array needs maxItems 1..100`)
    check(node['items'] as Record<string, unknown>, `${path}[]`, depth + 1, errors)
  }
  if (node['type'] === 'object' && node['properties']) {
    const props = node['properties'] as Record<string, Record<string, unknown>>
    if (Object.keys(props).length > 32) errors.push(`${path}: over 32 properties`)
    for (const [name, child] of Object.entries(props)) {
      if (name.length > 40) errors.push(`${path}.${name}: name over 40`)
      check(child, `${path}.${name}`, depth + 1, errors)
    }
    for (const r of (node['required'] as string[] | undefined) ?? []) if (!(r in props)) errors.push(`${path}: required ${r} is not a property`)
  }
}

describe('zene-scenes actions', () => {
  it('RF-05 declares the five ADR-0006 actions within Deska limits', () => {
    expect(ACTIONS.map((a) => a.name)).toEqual(['create_scene', 'edit_scene', 'get_scene', 'get_screenshot', 'get_share_link'])
    expect(ACTIONS.length).toBeLessThanOrEqual(16)
    const errors: string[] = []
    for (const a of ACTIONS) {
      if (!/^[a-z][a-z0-9_]{0,39}$/.test(a.name)) errors.push(`${a.name}: bad name`)
      if (a.description.length < 1 || a.description.length > 300) errors.push(`${a.name}: description length`)
      if (a.kind === 'read' && !a.output) errors.push(`${a.name}: a read needs output`)
      if (a.kind === 'write' && a.output) errors.push(`${a.name}: a write cannot have output`)
      check(a.input, `${a.name}.input`, 1, errors)
      if (a.output) check(a.output, `${a.name}.output`, 1, errors)
    }
    expect(errors).toEqual([])
  })

  it('RF-05 pictures come back as deska-file ids', () => {
    const props = (name: string) => (ACTIONS.find((a) => a.name === name)?.output?.['properties'] ?? {}) as Record<string, Record<string, unknown>>
    expect(props('get_screenshot')['image']?.['format']).toBe('deska-file')
    expect(props('get_share_link')['qr']?.['format']).toBe('deska-file')
  })

  it('RF-05 the manifest asks for agent and never for network, embeds, account or open-url', () => {
    const m = panelManifest('0.1.0')
    expect(m.id).toBe('zene-scenes')
    expect(m.sdk).toBe(8)
    expect(m.permissions).toContain('agent')
    for (const p of ['network', 'embeds', 'account', 'open-url']) expect(m.permissions).not.toContain(p)
    expect(m.agent.summary.length).toBeLessThanOrEqual(200)
    expect(m.agent.summary).not.toMatch(/\n/)
  })
})
