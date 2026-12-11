import { versionPaths } from '@zene/scene-assembler'
import { describe, expect, it } from 'vitest'
import { objectKey } from './supabase-store.ts'

describe('RF-ASM-03 objectKey', () => {
  it('RF-ASM-03 the scenes bucket is not repeated as a folder inside itself', () => {
    expect(objectKey(versionPaths('abc', 2).web)).toBe('abc/v2/web.glb')
    expect(objectKey('abc/v2/ar.glb')).toBe('abc/v2/ar.glb')
  })
})
