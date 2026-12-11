// <SceneView>: walkthrough and overview of a SceneDoc (RF-VIS-01, RF-VIS-03).
// Sandbox-safe: no fetch, no storage, no CDN. Models arrive through a ViewerAssetSource.

import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useEffect, useImperativeHandle, useMemo, useRef, useState, type Ref } from 'react'
import type { Group } from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import type { Footprint, SceneDoc } from '@zene/scene-core'
import { loadModels, type ViewerAssetSource } from './asset-source.ts'
import { EYE_HEIGHT_M, framingFromDoc, orbitLimits, scaleOverview, type Framing, type WalkerPose } from './layout.ts'
import { buildSceneGroup } from './scene-graph.ts'
import { stepWalker, type WalkInput } from './walker.ts'

export type ViewMode = 'overview' | 'walk'

export interface SceneViewHandle {
  /**
   * PNG data URL of the current frame, for the Deska panel and the scene's saved capture.
   * The canvas is transparent; pass a CSS color to fill the background of the image.
   */
  screenshot(background?: string): string
}

export interface SceneViewProps {
  doc: SceneDoc
  footprints: ReadonlyMap<string, Footprint>
  source: ViewerAssetSource
  mode?: ViewMode
  /** Turn off the slow automatic orbit (reduced motion). */
  reduceMotion?: boolean
  /** Distance of the overview camera, as a factor of the default (below 1 comes closer). */
  overviewDistance?: number
  /** Stops drawing frames, for a host page nobody can see (Deska asks panels to rest while hidden). */
  paused?: boolean
  /** Called once the models are loaded and the first frame is drawn. */
  onReady?: (info: { missing: string[] }) => void
  ref?: Ref<SceneViewHandle>
}

const TAP_MAX_MOVE_PX = 6
const TAP_STEP_M = 1.5

export function Lights({ framing }: { framing: Framing }) {
  const span = Math.max(framing.width, framing.depth)
  return (
    <>
      <hemisphereLight args={[0xfff1dc, 0x8a7a66, 0.9]} />
      <directionalLight
        castShadow
        intensity={2.2}
        position={[span, span * 1.2, span * 0.4]}
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-span}
        shadow-camera-right={span}
        shadow-camera-top={span}
        shadow-camera-bottom={-span}
        shadow-camera-far={span * 4}
      />
    </>
  )
}

export function Rig({ framing, mode, reduceMotion }: { framing: Framing; mode: ViewMode; reduceMotion: boolean }) {
  const { camera, gl } = useThree()
  const pose = useRef<WalkerPose>(framing.start)
  const keys = useRef(new Set<string>())
  const drag = useRef({ active: false, moved: 0, dx: 0, dy: 0, lastX: 0, lastY: 0 })
  const tapStep = useRef(0)
  const controls = useRef<OrbitControls | null>(null)

  useEffect(() => {
    pose.current = framing.start
  }, [framing])

  // Overview: free camera (RF-VIS-03). Drag turns around the scene, wheel or pinch zooms, right drag or
  // two fingers pan. It turns slowly on its own until the first touch.
  useEffect(() => {
    // Taps and drags made in one mode must not move the camera in the other.
    tapStep.current = 0
    drag.current = { ...drag.current, dx: 0, dy: 0 }
    if (mode !== 'overview') return
    const o = framing.overview
    camera.position.set(...o.position)
    const c = new OrbitControls(camera, gl.domElement)
    c.target.set(...o.target)
    Object.assign(c, orbitLimits(o))
    c.enableDamping = true
    c.dampingFactor = 0.1
    c.autoRotate = !reduceMotion
    c.autoRotateSpeed = 0.6
    c.addEventListener('start', () => {
      c.autoRotate = false
    })
    c.update()
    controls.current = c
    return () => {
      c.dispose()
      controls.current = null
    }
  }, [mode, framing, camera, gl, reduceMotion])

  useEffect(() => {
    const el = gl.domElement
    const down = (e: PointerEvent) => {
      drag.current = { active: true, moved: 0, dx: 0, dy: 0, lastX: e.clientX, lastY: e.clientY }
      el.setPointerCapture?.(e.pointerId)
    }
    const move = (e: PointerEvent) => {
      const d = drag.current
      if (!d.active) return
      d.dx += e.clientX - d.lastX
      d.dy += e.clientY - d.lastY
      d.moved += Math.abs(e.clientX - d.lastX) + Math.abs(e.clientY - d.lastY)
      d.lastX = e.clientX
      d.lastY = e.clientY
    }
    const up = () => {
      if (drag.current.active && drag.current.moved < TAP_MAX_MOVE_PX) tapStep.current = TAP_STEP_M
      drag.current.active = false
    }
    const keyDown = (e: KeyboardEvent) => keys.current.add(e.code)
    const keyUp = (e: KeyboardEvent) => keys.current.delete(e.code)
    el.addEventListener('pointerdown', down)
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerup', up)
    el.addEventListener('pointercancel', up)
    window.addEventListener('keydown', keyDown)
    window.addEventListener('keyup', keyUp)
    return () => {
      el.removeEventListener('pointerdown', down)
      el.removeEventListener('pointermove', move)
      el.removeEventListener('pointerup', up)
      el.removeEventListener('pointercancel', up)
      window.removeEventListener('keydown', keyDown)
      window.removeEventListener('keyup', keyUp)
    }
  }, [gl])

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.1)
    if (mode === 'walk') {
      const k = keys.current
      const input: WalkInput = {
        forward: (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0) - (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0),
        strafe: (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) - (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0),
        lookDx: drag.current.dx,
        lookDy: drag.current.dy,
      }
      drag.current.dx = 0
      drag.current.dy = 0
      if (tapStep.current > 0) {
        // A tap advances a fixed distance over one frame-sized step.
        input.forward = 1
        const stepDt = tapStep.current / 2.2
        tapStep.current = 0
        pose.current = stepWalker(pose.current, input, stepDt, { width: framing.width, depth: framing.depth })
      } else {
        pose.current = stepWalker(pose.current, input, dt, { width: framing.width, depth: framing.depth })
      }
      camera.position.set(pose.current.x, EYE_HEIGHT_M, pose.current.z)
      camera.rotation.set(pose.current.pitch, pose.current.yaw, 0, 'YXZ')
      return
    }
    controls.current?.update(dt)
  })
  return null
}

export function ShotHandle({ target }: { target: Ref<SceneViewHandle> | undefined }) {
  const { gl, scene, camera } = useThree()
  useImperativeHandle(
    target,
    () => ({
      screenshot(background) {
        gl.render(scene, camera)
        const frame = gl.domElement
        if (!background) return frame.toDataURL('image/png')
        const out = document.createElement('canvas')
        out.width = frame.width
        out.height = frame.height
        const ctx = out.getContext('2d')
        if (!ctx) return frame.toDataURL('image/png')
        ctx.fillStyle = background
        ctx.fillRect(0, 0, out.width, out.height)
        ctx.drawImage(frame, 0, 0)
        return out.toDataURL('image/png')
      },
    }),
    [gl, scene, camera],
  )
  return null
}

function Content({ doc, footprints, models }: { doc: SceneDoc; footprints: ReadonlyMap<string, Footprint>; models: ReadonlyMap<string, Group> }) {
  const group = useMemo(() => {
    const g = buildSceneGroup(doc, footprints, models)
    g.traverse((n) => {
      n.castShadow = true
      n.receiveShadow = true
    })
    return g
  }, [doc, footprints, models])
  return <primitive object={group} />
}

export function SceneView({ doc, footprints, source, mode = 'overview', reduceMotion = false, overviewDistance = 1, paused = false, onReady, ref }: SceneViewProps) {
  const [models, setModels] = useState<ReadonlyMap<string, Group>>(new Map())
  const onReadyRef = useRef(onReady)
  onReadyRef.current = onReady

  useEffect(() => {
    let cancelled = false
    void loadModels(source, doc.objects.map((o) => o.asset)).then(({ models: loaded, missing }) => {
      if (cancelled) return
      setModels(loaded)
      // One frame later, so "ready" means the models are really on screen.
      requestAnimationFrame(() => onReadyRef.current?.({ missing }))
    })
    return () => {
      cancelled = true
    }
  }, [source, doc.objects])

  const framing = useMemo(() => {
    const f = framingFromDoc(doc)
    return overviewDistance === 1 ? f : { ...f, overview: scaleOverview(f.overview, overviewDistance) }
  }, [doc, overviewDistance])

  return (
    <Canvas
      shadows
      frameloop={paused ? 'never' : 'always'}
      // Transparent: the page's `stage` background from @zene/ui shows through (design v1.0).
      gl={{ preserveDrawingBuffer: true, antialias: true, alpha: true }}
      camera={{ fov: 60, near: 0.05, far: 500, position: [0, EYE_HEIGHT_M, 0] }}
      style={{ width: '100%', height: '100%', touchAction: 'none' }}
    >
      <Lights framing={framing} />
      <Content doc={doc} footprints={footprints} models={models} />
      <Rig framing={framing} mode={mode} reduceMotion={reduceMotion} />
      <ShotHandle target={ref} />
    </Canvas>
  )
}
