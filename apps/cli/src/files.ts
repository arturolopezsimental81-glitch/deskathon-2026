// Local files the CLI touches: the edit keys it keeps, and the panel and skill it installs.

import { chmod, cp, mkdir, readFile, stat, writeFile } from 'node:fs/promises'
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

const exists = (p: string) => stat(p).then(() => true, () => false)

/**
 * Copies the built panel to `dest` for Deska's "Load a folder". Overwrites an older copy of the panel,
 * never a folder that holds something else.
 */
export async function installPanel(source: string, dest: string): Promise<void> {
  if (!(await exists(path.join(source, 'panel.json')))) throw new Error(`El paquete no trae el panel (${source}).`)
  if ((await exists(dest)) && !(await exists(path.join(dest, 'panel.json')))) {
    throw new Error(`${dest} ya existe y no es un panel de Zene. Elige otra carpeta: zene panel <carpeta>.`)
  }
  await cp(source, dest, { recursive: true, force: true })
}

export async function installSkill(source: string, destDir: string): Promise<string> {
  await mkdir(destDir, { recursive: true })
  const target = path.join(destDir, 'SKILL.md')
  await cp(source, target, { force: true })
  return target
}

/** Claude Code's personal skills folder, which agents in Deska read. */
export const defaultSkillDir = () => path.join(homedir(), '.claude', 'skills', 'zene')
