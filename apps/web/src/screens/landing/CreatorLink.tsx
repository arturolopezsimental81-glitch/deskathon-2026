// A direct way to the creator (/crear) besides the landing's own box (RF-UX-04). The landing's
// «Crear escena» stays the only primary: this is a secondary button in the header and a text
// link under the hero box. Both are real links, so they open in a new tab too.

import { buttonVariants, cn } from '@zene/ui'
import { ArrowRight } from 'lucide-react'
import type { MouseEvent } from 'react'
import { createPath } from '../../lib/route.ts'

export function CreatorLink({
  label,
  shortLabel,
  navigate,
  look,
  className,
}: {
  label: string
  /** Shown under 640 px, where the header has no room for the whole label. */
  shortLabel?: string
  navigate: (path: string) => void
  look: 'button' | 'text'
  className?: string
}) {
  const href = createPath('')
  // Plain clicks stay in the app; modified clicks (new tab, new window) keep the browser's behavior.
  const onClick = (e: MouseEvent<HTMLAnchorElement>) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    e.preventDefault()
    navigate(href)
  }
  const style =
    look === 'button'
      ? buttonVariants({ variant: 'secondary', size: 'sm' })
      : 'inline-flex min-h-11 items-center gap-1.5 font-medium text-primary underline-offset-4 hover:underline [&_svg]:size-4'
  return (
    <a href={href} onClick={onClick} className={cn(style, className)} aria-label={shortLabel ? label : undefined}>
      {shortLabel ? (
        <>
          <span className="sm:hidden">{shortLabel}</span>
          <span className="hidden sm:inline">{label}</span>
        </>
      ) : (
        label
      )}
      <ArrowRight aria-hidden="true" />
    </a>
  )
}
