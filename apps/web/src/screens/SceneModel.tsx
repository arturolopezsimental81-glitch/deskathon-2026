// Downloads a scene's web.glb and shows it with the viewer. The web may fetch; the viewer may not.

import { SceneStage } from '@zene/ui'
import { ModelView, type ViewMode } from '@zene/viewer'
import { useEffect, useState, type ReactNode } from 'react'

const reduceMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

export function SceneModel({ url, mode = 'overview', overlay, className }: { url: string | null; mode?: ViewMode; overlay?: ReactNode; className?: string }) {
  const [data, setData] = useState<ArrayBuffer | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    if (!url) return
    let cancelled = false
    setFailed(false)
    fetch(url)
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
      .then(
        (buf) => {
          if (!cancelled) setData(buf)
        },
        () => {
          if (!cancelled) setFailed(true)
        },
      )
    return () => {
      cancelled = true
    }
  }, [url])

  return (
    <SceneStage className={className} overlay={overlay}>
      <div role="group" aria-roledescription="visor 3D" aria-label="Escena en 3D" tabIndex={0} className="size-full outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
        {data ? <ModelView data={data} mode={mode} reduceMotion={reduceMotion()} onError={() => setFailed(true)} /> : null}
      </div>
      {failed ? <p className="absolute inset-x-0 bottom-4 text-center text-sm text-muted-foreground">No pudimos cargar la escena en 3D.</p> : null}
    </SceneStage>
  )
}
