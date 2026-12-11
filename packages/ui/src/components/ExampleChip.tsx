import type { ReactNode } from 'react'
import { cn } from '../lib/cn.ts'

// Level 3 component: a ready-made request with a scene thumbnail. Tapping it fills the prompt box and
// does not send. The chosen one keeps a 2 px green border and aria-pressed.
export function ExampleChip({
  label,
  thumbnail,
  pressed = false,
  onSelect,
  disabled = false,
  className,
}: {
  label: string
  /** A 36 px render of the scene. */
  thumbnail: ReactNode
  pressed?: boolean
  onSelect: () => void
  disabled?: boolean
  className?: string
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      disabled={disabled}
      onClick={onSelect}
      className={cn(
        'inline-flex h-12 items-center gap-3 rounded-md border bg-card pr-4 pl-1.5 text-sm font-medium text-foreground transition-[border-color,background-color] duration-150 ease-zene hover:bg-accent disabled:opacity-50',
        pressed ? 'border-2 border-primary pl-[5px]' : 'border-input-strong',
        className,
      )}
    >
      <span className="size-9 flex-none overflow-hidden rounded-sm bg-stage" aria-hidden="true">
        {thumbnail}
      </span>
      {label}
    </button>
  )
}
