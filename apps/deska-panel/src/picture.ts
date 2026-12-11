// Pictures for agents: get_screenshot and the QR of get_share_link.
// Drawn by hand in one call (render, then toBlob), never through a frame loop, so it works the same in
// the hidden connector page (ADR-0006, "Regla para get_screenshot").

import { Color, DirectionalLight, HemisphereLight, PerspectiveCamera, Scene, WebGLRenderer, type Group } from 'three'
import QRCode from 'qrcode'
import type { Footprint, SceneDoc } from '@zene/scene-core'
import { buildSceneGroup, EYE_HEIGHT_M, loadModels, overviewPose, scaleOverview, startPose, type ViewerAssetSource } from '@zene/viewer'
import { PANEL_OVERVIEW_DISTANCE } from './assets.ts'
import type { View } from './actions.ts'

const WIDTH = 1280
const HEIGHT = 800
const BACKGROUND = new Color('#e9e3d8')

const cache = new Map<string, Group>()

async function modelsFor(doc: SceneDoc, source: ViewerAssetSource): Promise<ReadonlyMap<string, Group>> {
  const wanted = doc.objects.map((o) => o.asset).filter((id) => !cache.has(id))
  const { models } = await loadModels(source, wanted)
  for (const [id, model] of models) cache.set(id, model)
  return cache
}

function placeCamera(camera: PerspectiveCamera, doc: SceneDoc, view: View) {
  if (view === 'first_person') {
    const pose = startPose(doc)
    camera.position.set(pose.x, EYE_HEIGHT_M, pose.z)
    camera.rotation.set(pose.pitch, pose.yaw, 0, 'YXZ')
    return
  }
  const { position, target } = scaleOverview(overviewPose(doc), PANEL_OVERVIEW_DISTANCE)
  if (view === 'top') {
    const span = Math.max(doc.grid.w, doc.grid.d)
    // A hair off straight down, so lookAt keeps north at the top of the picture.
    camera.position.set(target[0], span * 1.35, target[2] + 0.01)
  } else {
    camera.position.set(...position)
  }
  camera.lookAt(...target)
}

export function makePicture(footprints: ReadonlyMap<string, Footprint>, source: ViewerAssetSource) {
  return async function picture(doc: SceneDoc, view: View): Promise<Blob> {
    const models = await modelsFor(doc, source)
    const canvas = document.createElement('canvas')
    canvas.width = WIDTH
    canvas.height = HEIGHT
    const renderer = new WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true })
    try {
      renderer.setSize(WIDTH, HEIGHT, false)
      renderer.shadowMap.enabled = true
      const scene = new Scene()
      scene.background = BACKGROUND
      const span = Math.max(doc.grid.w, doc.grid.d)
      scene.add(new HemisphereLight(0xfff1dc, 0x8a7a66, 0.9))
      const sun = new DirectionalLight(0xffffff, 2.2)
      sun.position.set(span, span * 1.2, span * 0.4)
      sun.castShadow = true
      scene.add(sun)
      scene.add(buildSceneGroup(doc, footprints, models))
      const camera = new PerspectiveCamera(view === 'first_person' ? 70 : 50, WIDTH / HEIGHT, 0.05, 500)
      placeCamera(camera, doc, view)
      renderer.render(scene, camera)
      return await new Promise<Blob>((resolve, reject) =>
        canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('toBlob returned null'))), 'image/png'),
      )
    } finally {
      renderer.dispose()
      renderer.forceContextLoss()
    }
  }
}

/** PNG of the share link's QR. Built from a data URL in memory: the panel has no network. */
export async function qrPicture(url: string): Promise<Blob> {
  const dataUrl = await QRCode.toDataURL(url, { margin: 2, width: 512, color: { dark: '#000000', light: '#ffffff' } })
  const bytes = Uint8Array.from(atob(dataUrl.slice(dataUrl.indexOf(',') + 1)), (c) => c.charCodeAt(0))
  return new Blob([bytes], { type: 'image/png' })
}
