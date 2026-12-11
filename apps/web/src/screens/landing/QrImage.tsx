// A QR code, always black on white (qrcode's default colors) in both themes so phone cameras read it.

import QRCode from 'qrcode'
import { useEffect, useState } from 'react'

/** The QR as an SVG string. Exported for the ShareCard, which draws its own white frame. */
export function useQrSvg(url: string): string | null {
  const [svg, setSvg] = useState<string | null>(null)
  useEffect(() => {
    let alive = true
    QRCode.toString(url, { type: 'svg', margin: 1 }).then(
      (s) => alive && setSvg(s),
      () => alive && setSvg(null),
    )
    return () => {
      alive = false
    }
  }, [url])
  return svg
}

export function QrSvg({ svg, size }: { svg: string | null; size: number }) {
  return <span aria-hidden="true" className="block [&>svg]:size-full" style={{ width: size, height: size }} dangerouslySetInnerHTML={svg ? { __html: svg } : undefined} />
}

export function QrImage({ url, label, size }: { url: string; label: string; size: number }) {
  const svg = useQrSvg(url)
  return (
    <div role="img" aria-label={label} className="flex-none rounded-md border bg-white p-2">
      <QrSvg svg={svg} size={size} />
    </div>
  )
}
