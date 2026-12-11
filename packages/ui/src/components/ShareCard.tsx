import { Box, Check, Copy, Download, Footprints } from 'lucide-react'
import { useId, type ReactNode } from 'react'
import { cn } from '../lib/cn.ts'
import { Button } from '../primitives/Button.tsx'

export interface ShareCardProps {
  url: string
  /** The host copies (navigator.clipboard on the web, deska.clipboard in the panel). */
  onCopy: () => void
  copied?: boolean
  /** The QR image, always black on white so cameras can read it, also in dark mode. */
  qr?: ReactNode
  /** Opens the public walkthrough (WASD on a computer) on this device, without copying the link. */
  onWalk?: () => void
  onViewAr?: () => void
  arSupported?: boolean
  onExport?: () => void
  exporting?: boolean
  /** Shown when a new version is ready under the same link. */
  versionNote?: string
  className?: string
}

// Level 3 component: the share card of design system v1.0. «Copiar enlace» is the main action; the QR,
// «Recorrer aquí», «Ver en AR» and «Exportar .glb» are secondary.
export function ShareCard({
  url,
  onCopy,
  copied = false,
  qr,
  onWalk,
  onViewAr,
  arSupported = true,
  onExport,
  exporting = false,
  versionNote,
  className,
}: ShareCardProps) {
  const fieldId = useId()
  return (
    <section aria-labelledby={`${fieldId}-title`} className={cn('grid gap-5 rounded-lg border bg-card p-6', className)}>
      <div className="grid gap-1">
        <h2 id={`${fieldId}-title`} className="font-display text-2xl font-semibold tracking-tight">
          Comparte tu escena
        </h2>
        <p className="text-sm text-muted-foreground">{versionNote ?? 'Cualquiera con el enlace puede verla.'}</p>
      </div>

      <div className="grid gap-1.5">
        <label htmlFor={fieldId} className="text-sm font-medium">
          Enlace
        </label>
        <div className="flex flex-wrap gap-2">
          <input
            id={fieldId}
            readOnly
            value={url}
            onFocus={(e) => e.currentTarget.select()}
            className="h-11 min-w-0 flex-1 rounded-md border border-input-strong bg-background px-3 text-sm text-foreground"
          />
          <Button onClick={onCopy}>
            {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
            {copied ? 'Copiado' : 'Copiar enlace'}
          </Button>
        </div>
        {/* One live region announces the copy; the button label itself is not live. */}
        <span className="sr-only-zene" aria-live="polite" aria-atomic="true">
          {copied ? 'Enlace copiado' : ''}
        </span>
      </div>

      <div className="flex flex-wrap items-start gap-4">
        {qr ? (
          <div className="rounded-md border bg-white p-2" aria-label={`Código QR de ${url}`} role="img">
            {qr}
          </div>
        ) : null}
        <div className="grid min-w-0 flex-1 gap-3">
          <div className="grid gap-1">
            <p className="text-sm font-medium">Escanéalo con tu celular</p>
            <p className="text-sm text-muted-foreground">
              Ábrela en el celular y ponla sobre la mesa con realidad aumentada, o descarga el modelo para Blender o Godot.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {onWalk ? (
              <Button variant="secondary" onClick={onWalk}>
                <Footprints aria-hidden="true" />
                Recorrer aquí
              </Button>
            ) : null}
            {onViewAr ? (
              <Button variant="secondary" onClick={onViewAr} disabled={!arSupported}>
                <Box aria-hidden="true" />
                {arSupported ? 'Ver en AR' : 'Sin soporte AR'}
              </Button>
            ) : null}
            {onExport ? (
              <Button variant="ghost" onClick={onExport} loading={exporting}>
                {exporting ? null : <Download aria-hidden="true" />}
                {exporting ? 'Exportando…' : 'Exportar .glb'}
              </Button>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  )
}
