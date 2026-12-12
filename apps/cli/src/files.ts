// Local files the CLI touches: the edit keys it keeps and the skill it installs.

import { chmod, mkdir, readFile, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import path from 'node:path'

/** Where edit keys live: one per scene, so `zene edit <id>` works without the secret link. */
export function keysPath(env: NodeJS.ProcessEnv = process.env): string {
  const base = env['XDG_CONFIG_HOME'] || path.join(homedir(), '.config')
  return path.join(base, 'zene', 'keys.json')
}

export async function readKeys(file: string): Promise<Record<string, string>> {
  try {
    const parsed = JSON.parse(await readFile(file, 'utf8')) as unknown
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? (parsed as Record<string, string>) : {}
  } catch {
    return {}
  }
}

export async function saveKey(file: string, sceneId: string, key: string): Promise<void> {
  const keys = await readKeys(file)
  keys[sceneId] = key
  await mkdir(path.dirname(file), { recursive: true })
  await writeFile(file, JSON.stringify(keys, null, 2) + '\n', { mode: 0o600 })
  // writeFile's mode only applies on creation; an older file gets it now.
  await chmod(file, 0o600)
}

/** `https://zene.pluver.com/c/<id>?key=<key>` → { id, key }. Null for anything else. */
export function parseEditUrl(value: string): { id: string; key: string } | null {
  try {
    const url = new URL(value)
    const id = /^\/c\/([^/]+)$/.exec(url.pathname)?.[1]
    const key = url.searchParams.get('key')
    return id && key ? { id: decodeURIComponent(id), key } : null
  } catch {
    return null
  }
}

export async function installSkill(source: string, destDir: string, version: string): Promise<string> {
  await mkdir(destDir, { recursive: true })
  const target = path.join(destDir, 'SKILL.md')
  const text = (await readFile(source, 'utf8')).trimEnd()
  await writeFile(target, `${text}\n\n${skillStamp(version)}\n`)
  return target
}

/** The last line of every SKILL.md the CLI writes: marks it as ours and says which version wrote it. */
export const skillStamp = (version: string) => `<!-- zene-skill ${version} -->`
const STAMP = /<!-- zene-skill (\S+) -->/

/**
 * Installs the skill the first time an agent runs the CLI, and updates a copy an older version wrote.
 * A SKILL.md without the stamp was written or changed by the person, so it is left alone.
 */
export async function ensureSkill(source: string, destDir: string, version: string): Promise<'installed' | 'updated' | 'kept'> {
  const target = path.join(destDir, 'SKILL.md')
  let current: string | null = null
  try {
    current = await readFile(target, 'utf8')
  } catch {
    current = null
  }
  if (current !== null) {
    const installed = STAMP.exec(current)?.[1]
    if (installed === undefined || installed === version) return 'kept'
  }
  await mkdir(destDir, { recursive: true })
  const text = (await readFile(source, 'utf8')).trimEnd()
  await writeFile(target, `${text}\n\n${skillStamp(version)}\n`)
  return current === null ? 'installed' : 'updated'
}

/** Claude Code's personal skills folder, which agents in Deska read. */
export const defaultSkillDir = () => path.join(homedir(), '.claude', 'skills', 'zene')
