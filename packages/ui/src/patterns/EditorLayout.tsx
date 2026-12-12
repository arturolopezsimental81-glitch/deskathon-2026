import type { ReactNode } from 'react'
import { cn } from '../lib/cn.ts'

// Level 4 pattern: conversation on the left (420 px: history and prompt box), the stage on the right,
// on one continuous background (no hard split between a panel and the scene). On a phone the stage is
// tall (4:5), the history opens as a bottom sheet and the actions sit within thumb reach.
export function EditorLayout({
  header,
  conversation,
  composer,
  stage,
  phoneActions,
  className,
}: {
  header?: ReactNode
  conversation: ReactNode
  composer: ReactNode
  stage: ReactNode
  /** Phone only: «Ver en AR» (secondary) and «Compartir» (the one green button). */
  phoneActions?: ReactNode
  className?: string
}) {
  return (
    <div className={cn('grid min-h-dvh bg-background md:h-dvh md:grid-cols-[420px_1fr] md:grid-rows-[auto_1fr]', className)}>
      {header ? <div className="px-4 pt-4 md:col-span-2 md:px-6">{header}</div> : null}
      <div className="p-3 md:order-2 md:p-6 md:pl-0">
        <div className="aspect-square md:aspect-auto md:h-full">{stage}</div>
      </div>
      <div className="flex min-h-0 flex-col md:order-1">
        <div className="min-h-0 flex-1 overflow-y-auto px-4 md:px-6 md:pt-2">{conversation}</div>
        <div className="sticky bottom-0 bg-background p-4 md:px-6 md:pb-6">
          {phoneActions ? <div className="mb-3 grid grid-cols-2 gap-2 md:hidden">{phoneActions}</div> : null}
          {composer}
        </div>
      </div>
    </div>
  )
}
