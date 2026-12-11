import type { ReactNode } from 'react'
import { cn } from '../lib/cn.ts'

// Level 4 pattern: conversation on the left (~380 px), live scene on the right. On a phone the scene
// goes on top (55 % of the height) and the conversation below, with the prompt pinned to the bottom.
export function EditorLayout({
  conversation,
  scene,
  composer,
  className,
}: {
  conversation: ReactNode
  scene: ReactNode
  composer: ReactNode
  className?: string
}) {
  return (
    <div
      className={cn(
        'grid h-dvh grid-rows-[55dvh_1fr_auto] bg-background md:grid-cols-[380px_1fr] md:grid-rows-[1fr_auto]',
        className,
      )}
    >
      <div className="order-1 min-h-0 p-3 md:order-2 md:row-span-2 md:p-6">{scene}</div>
      <div className="order-2 min-h-0 overflow-y-auto px-4 md:order-1 md:px-6 md:pt-6">{conversation}</div>
      <div className="order-3 border-t bg-background p-4 md:col-start-1 md:px-6 md:pb-6">{composer}</div>
    </div>
  )
}
