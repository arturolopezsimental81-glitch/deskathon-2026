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
  /** Texts of the card. Spanish by default (the Deska panel uses it as is). */
  labels?: Partial<ShareCardLabels>
  /**
   * «Copiar enlace» is the screen's primary action by default. A page whose primary action is another one
   * (the landing: «Crear escena») passes 'secondary' to keep a single green button.
   */
  copyVariant?: 'primary' | 'secondary'
  /** Heading level of the title: h2 by default, h3 when the card sits under a section's h2. */
  headingLevel?: 'h2' | 'h3'
  className?: string
}

export interface ShareCardLabels {
  title: string
  anyone: string
  link: string
  copy: string
  copied: string
  /** Announced once by the live region after a copy. */
  linkCopied: string
  qr: (url: string) => string
  scan: string
  scanHint: string
  walk: string
  viewAr: string
  noAr: string
  export: string
  exporting: string
}

export const SHARE_CARD_LABELS: ShareCardLabels = {
  title: 'Comparte tu escena',
  anyone: 'Cualquiera con el enlace puede verla.',
  link: 'Enlace',
  copy: 'Copiar enlace',
  copied: 'Copiado',
  linkCopied: 'Enlace copiado',
  qr: (url) => `Código QR de ${url}`,
  scan: 'Escanéalo con tu celular',
  scanHint: 'Ábrela en el celular y ponla sobre la mesa con realidad aumentada, o descarga el modelo para Blender o Godot.',
  walk: 'Recorrer aquí',
  viewAr: 'Ver en AR',
  noAr: 'Sin soporte AR',
  export: 'Exportar .glb',
  exporting: 'Exportando…',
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
  labels,
  copyVariant = 'primary',
  headingLevel = 'h2',
  className,
}: ShareCardProps) {
  const fieldId = useId()
  const l = { ...SHARE_CARD_LABELS, ...labels }
  const Heading = headingLevel
  return (
    <section aria-labelledby={`${fieldId}-title`} className={cn('grid gap-5 rounded-lg border bg-card p-6', className)}>
      <div className="grid gap-1">
        <Heading id={`${fieldId}-title`} className="font-display text-2xl font-semibold tracking-tight">
          {l.title}
        </Heading>
        <p className="text-sm text-muted-foreground">{versionNote ?? l.anyone}</p>
      </div>

      <div className="grid gap-1.5">
        <label htmlFor={fieldId} className="text-sm font-medium">
          {l.link}
        </label>
        <div className="flex flex-wrap gap-2">
          <input
            id={fieldId}
            readOnly
            value={url}
            onFocus={(e) => e.currentTarget.select()}
            className="h-11 min-w-0 flex-1 rounded-md border border-input-strong bg-background px-3 text-sm text-foreground"
          />
          <Button variant={copyVariant} onClick={onCopy}>
            {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
            {copied ? l.copied : l.copy}
          </Button>
        </div>
        {/* One live region announces the copy; the button label itself is not live. */}
        <span className="sr-only-zene" aria-live="polite" aria-atomic="true">
          {copied ? l.linkCopied : ''}
        </span>
      </div>

      <div className="flex flex-wrap items-start gap-4">
        {qr ? (
          <div className="rounded-md border bg-white p-2" aria-label={l.qr(url)} role="img">
            {qr}
          </div>
        ) : null}
        <div className="grid min-w-0 flex-1 gap-3">
          <div className="grid gap-1">
            <p className="text-sm font-medium">{l.scan}</p>
            <p className="text-sm text-muted-foreground">{l.scanHint}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {onWalk ? (
              <Button variant="secondary" onClick={onWalk}>
                <Footprints aria-hidden="true" />
                {l.walk}
              </Button>
            ) : null}
            {onViewAr ? (
              <Button variant="secondary" onClick={onViewAr} disabled={!arSupported}>
                <Box aria-hidden="true" />
                {arSupported ? l.viewAr : l.noAr}
              </Button>
            ) : null}
            {onExport ? (
              <Button variant="ghost" onClick={onExport} loading={exporting}>
                {exporting ? null : <Download aria-hidden="true" />}
                {exporting ? l.exporting : l.export}
              </Button>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  )
}
