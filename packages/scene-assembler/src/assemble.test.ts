import { Document, NodeIO, type Node } from '@gltf-transform/core'
import { getBounds } from '@gltf-transform/functions'
import { computeTransforms, type Footprint, type SceneDoc } from '@zene/scene-core'
import { describe, expect, it } from 'vitest'
import { AR_SIZE_M, assembleScene, buildGlbs, versionPaths, type AssetSource } from './index.ts'
import { addBox } from './box.ts'

const footprints = new Map<string, Footprint>([
  ['test/altar', { w: 1, d: 1, height: 1 }],
  ['test/stela', { w: 1, d: 2, height: 2 }],
])

/** Test assets: one colored box per id, with its origin at the center of its base. */
const source: AssetSource = {
  async load(id) {
    const f = footprints.get(id)
    if (!f) return null
    const doc = new Document()
    doc.createBuffer()
    const node = addBox(doc, id, [f.w, f.height, f.d], [0, f.height / 2, 0], [0.8, 0.5, 0.2, 1])
    doc.createScene('asset').addChild(node)
    return doc
  },
}

const scene = (): SceneDoc => ({
  version: 2,
  title: 'Templo maya',
  prompt: 'un templo maya',
  grid: { w: 10, d: 8 },
  entrance: { x: 5, z: 0, side: 's' },
  walls: [{ from: [0, 8], to: [10, 8] }],
  objects: [
    { asset: 'test/altar', x: 4, y: 0, z: 4, rot: 0, scale: 1 },
    { asset: 'test/stela', x: 1, y: 0, z: 1, rot: 90, scale: 1 },
    { asset: 'test/altar', x: 8, y: 0, z: 5, rot: 0, scale: 1 },
  ],
})

const names = (doc: Document) => doc.getRoot().listNodes().map((n) => n.getName())
const objectNodes = (doc: Document): Node[] => doc.getRoot().listNodes().filter((n) => /^obj_\d+_/.test(n.getName()))

describe('RF-ASM-01 assembleScene', () => {
  it('RF-ASM-01 web has floor, walls and one node per object at the computed position', async () => {
    const { document, missing } = await assembleScene(scene(), footprints, source, 'web')
    expect(missing).toEqual([])
    expect(names(document)).toContain('floor')
    expect(names(document)).toContain('wall_0')
    const objs = objectNodes(document)
    expect(objs.map((n) => n.getName())).toEqual(['obj_0_test_altar', 'obj_1_test_stela', 'obj_2_test_altar'])
    const expected = computeTransforms(scene(), footprints)
    objs.forEach((n, i) => expect(n.getTranslation()).toEqual(expected[i]?.position))
    const q = objs[1]?.getRotation() ?? [0, 0, 0, 1]
    expect(q[1]).toBeCloseTo(Math.sin(Math.PI / 4))
    expect(q[3]).toBeCloseTo(Math.cos(Math.PI / 4))
  })

  it('RF-ASM-01 ar has no floor or walls, fits on a table and is centered', async () => {
    const { document } = await assembleScene(scene(), footprints, source, 'ar')
    expect(names(document)).not.toContain('floor')
    expect(names(document).some((n) => n.startsWith('wall_'))).toBe(false)
    expect(objectNodes(document)).toHaveLength(3)
    const root = document.getRoot().listScenes()[0]
    if (!root) throw new Error('no scene')
    const { min, max } = getBounds(root)
    expect(Math.max(max[0] - min[0], max[2] - min[2])).toBeLessThanOrEqual(AR_SIZE_M + 1e-6)
    const node = root.listChildren()[0]
    const t = node?.getTranslation() ?? [0, 0, 0]
    const s = node?.getScale()[0] ?? 1
    expect(t[0] + (scene().grid.w / 2) * s).toBeCloseTo(0)
    expect(t[2] + (scene().grid.d / 2) * s).toBeCloseTo(0)
  })

  it('RF-ASM-01 repeated assets share one mesh instead of copying it', async () => {
    const { document } = await assembleScene(scene(), footprints, source, 'ar')
    expect(document.getRoot().listMeshes()).toHaveLength(2)
  })

  it('RF-ASM-01 skips an asset the source does not have and reports it', async () => {
    const doc = scene()
    doc.objects.push({ asset: 'test/dragon', x: 0, y: 0, z: 0, rot: 0, scale: 1 })
    const { missing, document } = await assembleScene(doc, footprints, source, 'web')
    expect(missing).toEqual(['test/dragon'])
    expect(objectNodes(document)).toHaveLength(3)
  })

  it('RF-ASM-01 buildGlbs writes three valid .glb files that read back', async () => {
    const glbs = await buildGlbs(scene(), footprints, source)
    const io = new NodeIO()
    for (const key of ['web', 'ar', 'export'] as const) {
      const bytes = glbs[key]
      expect(new TextDecoder().decode(bytes.slice(0, 4))).toBe('glTF')
      const back = await io.readBinary(bytes)
      expect(objectNodes(back)).toHaveLength(3)
    }
    const exported = await io.readBinary(glbs.export)
    expect(exported.getRoot().listScenes()[0]?.getName()).toBe('Templo maya')
  })

  it('RF-ASM-01 assets that bring the same texture keep one copy of it', async () => {
    // Kenney kits ship one shared colormap.png; every asset of the kit embeds its own copy.
    // PNG signature and an IHDR chunk for a 1x1 image: enough for glTF-Transform to read its size.
    const png = new Uint8Array([
      137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82, 0, 0, 0, 1, 0, 0, 0, 1, 8, 6, 0, 0, 0, 0, 0, 0, 0,
    ])
    const textured: AssetSource = {
      async load(id) {
        const doc = (await source.load(id)) as Document
        const texture = doc.createTexture('colormap').setImage(png.slice()).setMimeType('image/png')
        for (const m of doc.getRoot().listMaterials()) m.setBaseColorTexture(texture)
        return doc
      },
    }
    const { document } = await assembleScene(scene(), footprints, textured, 'web')
    expect(document.getRoot().listTextures()).toHaveLength(1)
  })

  it('RF-ASM-01 each .glb marks its only scene as the default one', async () => {
    const glbs = await buildGlbs(scene(), footprints, source)
    const io = new NodeIO()
    for (const key of ['web', 'ar', 'export'] as const) {
      const root = (await io.readBinary(glbs[key])).getRoot()
      expect(root.listScenes()).toHaveLength(1)
      expect(root.getDefaultScene()).toBe(root.listScenes()[0])
    }
  })

  it('RF-ASM-02 export groups the structure and the objects under one root named after the scene', async () => {
    const { document } = await assembleScene(scene(), footprints, source, 'export')
    const [root] = document.getRoot().listScenes()[0]?.listChildren() ?? []
    expect(root?.getName()).toBe('Templo_maya')
    const groups = root?.listChildren() ?? []
    expect(groups.map((g) => g.getName())).toEqual(['structure', 'objects'])
    expect(groups[0]?.listChildren().map((n) => n.getName())).toEqual(['floor-col', 'wall_0-col'])
    expect(groups[1]?.listChildren().map((n) => n.getName())).toEqual(['obj_0_test_altar', 'obj_1_test_stela', 'obj_2_test_altar'])
  })

  it('RF-ASM-02 every mesh of the export has the -col suffix for Godot, and web keeps plain names', async () => {
    const exp = await assembleScene(scene(), footprints, source, 'export')
    const withMesh = exp.document.getRoot().listNodes().filter((n) => n.getMesh())
    expect(withMesh.length).toBeGreaterThan(0)
    for (const n of withMesh) expect(n.getName()).toMatch(/-col$/)
    const web = await assembleScene(scene(), footprints, source, 'web')
    expect(names(web.document).some((n) => n.endsWith('-col'))).toBe(false)
  })

  it('RNF-VIS-03 uses no compression extensions (no Draco, meshopt or KTX2)', async () => {
    const { document } = await assembleScene(scene(), footprints, source, 'web')
    expect(document.getRoot().listExtensionsUsed()).toEqual([])
  })
})

describe('RF-ASM-03 versionPaths', () => {
  it('RF-ASM-03 each version has its own folder', () => {
    expect(versionPaths('abc', 3)).toEqual({
      web: 'scenes/abc/v3/web.glb',
      ar: 'scenes/abc/v3/ar.glb',
      export: 'scenes/abc/v3/export.glb',
    })
  })
})
