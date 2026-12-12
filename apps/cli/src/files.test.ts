import { mkdtemp, readFile, stat, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { ensureSkill, installSkill, keysPath, parseEditUrl, readKeys, saveKey } from './files.ts'
import { toPanelInput } from './panel-input.ts'

const temp = () => mkdtemp(path.join(tmpdir(), 'zene-cli-'))

describe('zene CLI files', () => {
  it('RF-05 keeps edit keys per scene in a private file', async () => {
    const file = keysPath({ XDG_CONFIG_HOME: await temp() })
    expect(await readKeys(file)).toEqual({})
    await saveKey(file, 'a', 'k1')
    await saveKey(file, 'b', 'k2')
    expect(await readKeys(file)).toEqual({ a: 'k1', b: 'k2' })
    expect((await stat(file)).mode & 0o777).toBe(0o600)
  })

  it('RF-05 reads the scene id and key from the secret edit link', () => {
    expect(parseEditUrl('https://zene.pluver.com/c/3f1c-uuid?key=abc')).toEqual({ id: '3f1c-uuid', key: 'abc' })
    expect(parseEditUrl('https://zene.pluver.com/s/templo')).toBeNull()
    expect(parseEditUrl('3f1c-uuid')).toBeNull()
  })

  it('RF-05 installs the skill as SKILL.md', async () => {
    const dir = await temp()
    const source = path.join(dir, 'source.md')
    await writeFile(source, '# Zene')
    const target = await installSkill(source, path.join(dir, 'skills', 'zene'), '0.1.0')
    expect(await readFile(target, 'utf8')).toBe('# Zene\n\n<!-- zene-skill 0.1.0 -->\n')
  })

  it('RF-05 installs the skill by itself the first time and updates only a copy it wrote', async () => {
    const dir = await temp()
    const source = path.join(dir, 'source.md')
    const dest = path.join(dir, 'skills', 'zene')
    const target = path.join(dest, 'SKILL.md')
    await writeFile(source, '# Zene v1')
    expect(await ensureSkill(source, dest, '0.1.0')).toBe('installed')
    expect(await ensureSkill(source, dest, '0.1.0')).toBe('kept')

    await writeFile(source, '# Zene v2')
    expect(await ensureSkill(source, dest, '0.2.0')).toBe('updated')
    expect(await readFile(target, 'utf8')).toBe('# Zene v2\n\n<!-- zene-skill 0.2.0 -->\n')

    // The person rewrote it: no stamp, so a newer CLI leaves it alone.
    await writeFile(target, '# My own Zene skill')
    expect(await ensureSkill(source, dest, '0.3.0')).toBe('kept')
    expect(await readFile(target, 'utf8')).toBe('# My own Zene skill')
  })

  it('RF-05 prints the panel input with flat walls', () => {
    const input = toPanelInput('s1', 'https://zene.pluver.com/s/t', {
      version: 3,
      title: 'Templo',
      prompt: 'Un templo',
      grid: { w: 8, d: 6 },
      entrance: { x: 4, z: 0, side: 's' },
      walls: [{ from: [0, 0], to: [8, 0] }],
      objects: [{ asset: 'kenney/altar_01', x: 1, z: 2, y: 0, rot: 90, scale: 1 }],
    })
    expect(input).toMatchObject({ scene_id: 's1', version: 3, share_url: 'https://zene.pluver.com/s/t', walls: [{ x1: 0, z1: 0, x2: 8, z2: 0 }] })
  })
})
