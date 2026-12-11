import type { ReactNode } from 'react'
import { cn } from '../lib/cn.ts'
import { Button } from '../primitives/Button.tsx'
import { QrFrame } from './QrFrame.tsx'

export interface ShareCardProps {
  url: string
  /** The host copies (navigator.clipboard on the web, deska.clipboard in the panel). */
  onCopy: () => void
  copied?: boolean
  /** The QR image. The host draws it so this package stays free of network and canvas code. */
  qr?: ReactNode
  arHref?: string
  onExport?: () => void
  /** Shown when a new version is ready under the same link. */
  versionNote?: string
  className?: string
}

const COPIED_LABEL = 'Copiado'
const COPY_LABEL = 'Copiar enlace'

// Level 3 component: the happy ending. Copy is the one primary action; AR and export are secondary.
export function ShareCard({ url, onCopy, copied = false, qr, arHref, onExport, versionNote, className }: ShareCardProps) {
  return (
    <section aria-label="Compartir la escena" className={cn('grid gap-4 rounded-lg border bg-card p-4 shadow-float', className)}>
      <div className="grid gap-1">
        <h2 className="text-h2 text-foreground">Tu escena está lista</h2>
        <p className="text-small text-muted-foreground">{versionNote ?? 'Compártela con este enlace.'}</p>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <output className="min-w-0 flex-1 truncate rounded-md border bg-background px-3 py-2.5 text-body text-foreground">
          {url}
        </output>
        <Button onClick={onCopy}>{copied ? COPIED_LABEL : COPY_LABEL}</Button>
        {/* One live region announces the copy; the button label itself is not live (avoids double reading). */}
        <span className="sr-only-zene" aria-live="polite" aria-atomic="true">
          {copied ? 'Enlace copiado' : ''}
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-4">
        {qr ? <QrFrame>{qr}</QrFrame> : null}
        <div className="grid gap-1">
          {arHref ? (
            <a href={arHref} className="text-body font-semibold text-link underline-offset-4 hover:underline">
              Ver en AR
            </a>
          ) : null}
          {onExport ? (
            <Button variant="link" size="inline" onClick={onExport} className="justify-start">
              Exportar para Blender o Godot
            </Button>
          ) : null}
        </div>
      </div>
    </section>
  )
}
