// Downloads a scene's web.glb and shows it with the viewer. The web may fetch; the viewer may not.

import { SceneStage } from '@zene/ui'
import { ModelView, type SceneViewHandle, type ViewMode } from '@zene/viewer'
import { useEffect, useState, type ReactNode, type Ref } from 'react'
import { useLang } from '../lib/i18n.ts'

const reduceMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

export interface SceneModelProps {
  url: string | null
  mode?: ViewMode
  overlay?: ReactNode
  className?: string
  /** Handle of the viewer, for `screenshot()`. */
  viewerRef?: Ref<SceneViewHandle>
  /** Called with the model's URL once that model is drawn. */
  onReady?: (url: string) => void
}

export function SceneModel({ url, mode = 'overview', overlay, className, viewerRef, onReady }: SceneModelProps) {
  const { t } = useLang()
  const [loaded, setLoaded] = useState<{ url: string; data: ArrayBuffer } | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    if (!url) return
    let cancelled = false
    setFailed(false)
    fetch(url)
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
      .then(
        (buf) => {
          if (!cancelled) setLoaded({ url, data: buf })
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
      <div role="group" aria-roledescription={t('viewer.role')} aria-label={t('viewer.label')} tabIndex={0} className="size-full outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
        {loaded ? (
          <ModelView
            ref={viewerRef}
            data={loaded.data}
            mode={mode}
            reduceMotion={reduceMotion()}
            onReady={() => onReady?.(loaded.url)}
            onError={() => setFailed(true)}
          />
        ) : null}
      </div>
      {failed ? <p className="absolute inset-x-0 bottom-4 text-center text-sm text-muted-foreground">{t('viewer.loadError')}</p> : null}
    </SceneStage>
  )
}
