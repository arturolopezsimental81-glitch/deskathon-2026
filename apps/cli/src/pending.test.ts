import { describe, expect, it } from 'vitest'
import { DEFAULT_WAIT_S, pending, selfCommand } from './pending.ts'

describe('zene CLI still working', () => {
  it('RF-05 one call waits less than the two minutes an agent shell command gets by default', () => {
    expect(DEFAULT_WAIT_S).toBeLessThan(120)
  })

  it('RF-05 answers the exact command that keeps waiting, with the same output flags', () => {
    expect(pending('npx -y @rekdev/zene', 's1', 1, { json: true, quiet: true })).toMatchObject({
      status: 'working',
      scene_id: 's1',
      next: 'npx -y @rekdev/zene wait s1 --json --quiet',
    })
    expect(pending('npx -y @rekdev/zene', 's1', 3, { json: true, quiet: false }).next).toBe('npx -y @rekdev/zene wait s1 --min-version 3 --json')
  })

  it('RF-05 reruns itself the way it was started: npx, or node with its own path', () => {
    expect(selfCommand('/home/a/.npm/_npx/9f2c/node_modules/zene/dist/zene.mjs')).toBe('npx -y @rekdev/zene')
    expect(selfCommand(undefined)).toBe('npx -y @rekdev/zene')
    expect(selfCommand('/repo/apps/cli/dist/zene.mjs')).toBe('node /repo/apps/cli/dist/zene.mjs')
    expect(selfCommand('/my repo/zene.mjs')).toBe('node "/my repo/zene.mjs"')
  })
})
