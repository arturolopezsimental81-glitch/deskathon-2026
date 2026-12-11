// WebGL probe for a Deska panel: a spinning cube plus a read action that reports
// whether a GL context exists and whether a frame really rendered (pixel check).
import {
  BoxGeometry,
  Mesh,
  MeshNormalMaterial,
  PerspectiveCamera,
  Scene,
  WebGLRenderer,
} from 'three'

const out = document.getElementById('out')
const canvas = document.getElementById('c')

function probe() {
  const result = { webgl: false, renderer: '', pixel: '', frames: 0 }
  try {
    const renderer = new WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true })
    renderer.setSize(256, 256, false)
    const scene = new Scene()
    const camera = new PerspectiveCamera(50, 1, 0.1, 10)
    camera.position.z = 3
    const cube = new Mesh(new BoxGeometry(1, 1, 1), new MeshNormalMaterial())
    scene.add(cube)
    cube.rotation.set(0.5, 0.7, 0)
    renderer.render(scene, camera)
    const gl = renderer.getContext()
    const px = new Uint8Array(4)
    gl.readPixels(128, 128, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px)
    const dbg = gl.getExtension('WEBGL_debug_renderer_info')
    result.webgl = true
    result.renderer = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : 'unknown'
    result.pixel = Array.from(px).join(',')
    // Only animate when somebody can see the page; the hidden page renders once.
    if (deska.place !== 'connector') {
      renderer.setAnimationLoop(() => {
        cube.rotation.y += 0.02
        renderer.render(scene, camera)
        result.frames += 1
      })
    }
  } catch (err) {
    result.renderer = 'error: ' + String(err && err.message ? err.message : err)
  }
  return result
}

let last = null

// Listeners go before ready() so the hidden page can answer in time (RNF-DSK-03).
deska.on('agent.action', async ({ callId, action }) => {
  if (action === 'probe_webgl') {
    last = last ?? probe()
    await deska.agent.respond(callId, {
      webgl: last.webgl,
      renderer: last.renderer.slice(0, 200),
      pixel: last.pixel,
      place: String(deska.place),
      frames: last.frames,
    })
    return
  }
  await deska.agent.respond(callId, { ok: false, error: 'unknown_action' })
})

const t0 = performance.now()
await deska.ready()
const readyMs = Math.round(performance.now() - t0)
last = probe()
out.textContent =
  `place=${deska.place} webgl=${last.webgl} pixel=${last.pixel} ready=${readyMs}ms\n${last.renderer}`
