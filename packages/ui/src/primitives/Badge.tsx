import { cva, type VariantProps } from 'class-variance-authority'
import type { HTMLAttributes } from 'react'
import { cn } from '../lib/cn.ts'

// Level 2 primitive: short status label. Tinted backgrounds keep the text in foreground (AA).
export const badgeVariants = cva('inline-flex items-center gap-1 rounded-sm px-1.5 py-0.5 text-xs font-medium', {
  variants: {
    tone: {
      neutral: 'bg-secondary text-secondary-foreground',
      success: 'bg-primary/10 text-foreground ring-1 ring-inset ring-primary',
      destructive: 'bg-destructive text-destructive-foreground',
    },
  },
  defaultVariants: { tone: 'neutral' },
})

export function Badge({ className, tone, ...props }: HTMLAttributes<HTMLSpanElement> & VariantProps<typeof badgeVariants>) {
  return <span className={cn(badgeVariants({ tone }), className)} {...props} />
}
