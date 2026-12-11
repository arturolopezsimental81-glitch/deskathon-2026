import type { HTMLAttributes } from 'react'
import { cn } from '../lib/cn.ts'

// Level 2 primitive: small label for counts and asset packs. Never clickable.
export function Tag({ className, ...props }: HTMLAttributes<HTMLSpanElement>) {
  return <span className={cn('inline-flex rounded-sm bg-tag px-2 py-0.5 text-small text-tag-ink', className)} {...props} />
}
