import { describe, expect, it, vi } from 'vitest'
import type { Footprint } from '@zene/scene-core'
import { createPanel, type PanelDeps } from './scenes.ts'

const SCENE = {
  scene_id: '3f1c2a9e-0000-4000-8000-000000000001',
  version: 1,
  title: 'Templo maya',
  prompt: 'Un templo maya con su plaza y un altar al centro',
  share_url: 'https://zene.pluver.com/s/templo-abc',
  grid: { w: 8, d: 8 },
  entrance: { x: 4, z: 0, side: 's' },
  walls: [{ x1: 0, z1: 0, x2: 8, z2: 0 }],
  objects: [
    { asset: 'kenney/altar_01', x: 3, z: 3, y: 0, rot: 0, scale: 1 },
    { asset: 'kenney/altar_01', x: 3, z: 3, y: 0, rot: 90, scale: 1 },
  ],
}

function setup(overrides: Partial<PanelDeps> = {}) {
  const data = new Map<string, unknown>()
  const footprints = new Map<string, Footprint>([['kenney/altar_01', { w: 1, d: 1, height: 1 }]])
  const deps: PanelDeps = {
    storage: {
      get: async <T,>(k: string) => (data.get(k) ?? null) as T | null,
      set: async (k, v) => void data.set(k, structuredClone(v)),
    },
    footprints,
    keepImage: vi.fn(async () => 'file-9'),
    picture: vi.fn(async () => new Blob(['png'])),
    qr: vi.fn(async () => new Blob(['qr'])),
    onSaved: vi.fn(),
    now: () => new Date('2026-12-11T10:00:00Z'),
    newId: () => 'local-1',
    ...overrides,
  }
  return { panel: createPanel(deps), deps, data }
}

describe('zene-scenes panel', () => {
  it('RF-05 create_scene saves the CLI output, answers its id and redraws the panel', async () => {
    const { panel, deps } = setup()
    expect(await panel.handle('create_scene', SCENE)).toEqual({ ok: true, revision: SCENE.scene_id })
    const saved = await panel.load()
    expect(saved?.doc.title).toBe('Templo maya')
    expect(saved?.doc.walls).toEqual([{ from: [0, 0], to: [8, 0] }])
    expect(deps.onSaved).toHaveBeenCalledOnce()
  })

  it('RF-05 create_scene without scene_id gets a local id', async () => {
    const { panel } = setup()
    const { scene_id: _, ...rest } = SCENE
    expect(await panel.handle('create_scene', rest)).toEqual({ ok: true, revision: 'local-1' })
  })

  it('RF-05 create_scene answers invalid on a bad scene, a bad id or a non https link', async () => {
    const { panel } = setup()
    expect(await panel.handle('create_scene', { ...SCENE, grid: { w: 999, d: 8 } })).toEqual({ ok: false, error: 'invalid' })
    expect(await panel.handle('create_scene', { ...SCENE, scene_id: 'has spaces' })).toEqual({ ok: false, error: 'invalid' })
    expect(await panel.handle('create_scene', { ...SCENE, share_url: 'javascript:alert(1)' })).toEqual({ ok: false, error: 'invalid' })
    expect(await panel.handle('create_scene', 'not an object')).toEqual({ ok: false, error: 'invalid' })
    expect(await panel.load()).toBeNull()
  })

  it('RF-05 get_scene returns the scene with the validator issues', async () => {
    const { panel } = setup()
    await panel.handle('create_scene', SCENE)
    const r = await panel.handle('get_scene', {})
    expect(r).toMatchObject({ scene_id: SCENE.scene_id, version: 1, title: 'Templo maya', share_url: SCENE.share_url })
    expect(r['issues']).toEqual([expect.objectContaining({ type: 'overlap', objects: '0,1' })])
    expect(await panel.handle('get_scene', { scene_id: 'nope' })).toEqual({ error: 'not_found' })
  })

  it('RF-05 edit_scene needs a newer version and keeps what it does not change', async () => {
    const { panel } = setup()
    await panel.handle('create_scene', SCENE)
    const objects = [SCENE.objects[0]]
    expect(await panel.handle('edit_scene', { scene_id: SCENE.scene_id, version: 1, objects })).toEqual({ ok: false, error: 'conflict' })
    expect(await panel.handle('edit_scene', { scene_id: 'nope', version: 2, objects })).toEqual({ ok: false, error: 'not_found' })
    expect(await panel.handle('edit_scene', { scene_id: SCENE.scene_id, version: 2, objects })).toEqual({ ok: true, revision: '2' })
    const saved = await panel.load(SCENE.scene_id)
    expect(saved?.doc).toMatchObject({ version: 2, title: 'Templo maya', objects })
    expect(saved?.share_url).toBe(SCENE.share_url)
  })

  it('RF-05 get_screenshot draws the requested view and answers a deska-file id', async () => {
    const { panel, deps } = setup()
    expect(await panel.handle('get_screenshot', {})).toEqual({ error: 'not_found' })
    await panel.handle('create_scene', SCENE)
    expect(await panel.handle('get_screenshot', { view: 'top' })).toEqual({ image: 'file-9' })
    expect(deps.picture).toHaveBeenCalledWith(expect.objectContaining({ title: 'Templo maya' }), 'top')
    expect(await panel.handle('get_screenshot', { view: 'sideways' })).toEqual({ error: 'invalid' })
  })

  it('RF-05 get_share_link answers the link and its QR picture', async () => {
    const { panel, deps } = setup()
    await panel.handle('create_scene', SCENE)
    expect(await panel.handle('get_share_link', { scene_id: SCENE.scene_id })).toEqual({ url: SCENE.share_url, qr: 'file-9' })
    expect(deps.qr).toHaveBeenCalledWith(SCENE.share_url)
  })

  it('RF-05 unknown actions answer invalid', async () => {
    const { panel } = setup()
    expect(await panel.handle('delete_everything', {})).toEqual({ ok: false, error: 'invalid' })
  })
})
