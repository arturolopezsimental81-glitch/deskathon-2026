// <ModelView>: walkthrough and overview of one assembled scene model (web.glb), for the web app,
// which gets the .glb URL from the API and not the SceneDoc (RF-VIS-01, RF-VIS-03).
// Sandbox-safe: the host hands the bytes in, the viewer never fetches.

import { Canvas } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState, type Ref } from 'react'
import { Box3, type Group } from 'three'
import { parseModel, type ModelData } from './asset-source.ts'
import { EYE_HEIGHT_M, framingFromBox, type Framing } from './layout.ts'
import { Lights, Rig, ShotHandle, type SceneViewHandle, type ViewMode } from './SceneView.tsx'

export interface ModelViewProps {
  data: ModelData
  mode?: ViewMode
  reduceMotion?: boolean
  onReady?: () => void
  onError?: (error: Error) => void
  ref?: Ref<SceneViewHandle>
}

export function ModelView({ data, mode = 'overview', reduceMotion = false, onReady, onError, ref }: ModelViewProps) {
  const [model, setModel] = useState<Group | null>(null)
  const callbacks = useRef({ onReady, onError })
  callbacks.current = { onReady, onError }

  useEffect(() => {
    let cancelled = false
    parseModel(data).then(
      (group) => {
        if (cancelled) return
        group.traverse((n) => {
          n.castShadow = true
          n.receiveShadow = true
        })
        setModel(group)
        requestAnimationFrame(() => callbacks.current.onReady?.())
      },
      (err: Error) => {
        if (!cancelled) callbacks.current.onError?.(err)
      },
    )
    return () => {
      cancelled = true
    }
  }, [data])

  const framing = useMemo<Framing | null>(() => {
    if (!model) return null
    const box = new Box3().setFromObject(model)
    return framingFromBox(box.min.toArray(), box.max.toArray())
  }, [model])

  return (
    <Canvas
      shadows
      gl={{ preserveDrawingBuffer: true, antialias: true, alpha: true }}
      camera={{ fov: 60, near: 0.05, far: 500, position: [0, EYE_HEIGHT_M, 0] }}
      style={{ width: '100%', height: '100%', touchAction: 'none' }}
    >
      {model && framing ? (
        <>
          <Lights framing={framing} />
          <primitive object={model} />
          <Rig framing={framing} mode={mode} reduceMotion={reduceMotion} />
        </>
      ) : null}
      <ShotHandle target={ref} />
    </Canvas>
  )
}
