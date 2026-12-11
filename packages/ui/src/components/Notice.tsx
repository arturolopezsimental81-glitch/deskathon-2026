import { CircleAlert, Info } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '../lib/cn.ts'

// Level 3 component: inline notice and toast body. Popover background, firm input border, no shadow.
// The icon carries the state color; the text stays in foreground and muted-foreground.
export function Notice({
  tone = 'info',
  title,
  children,
  action,
  className,
}: {
  tone?: 'info' | 'destructive'
  title: string
  children?: ReactNode
  action?: ReactNode
  className?: string
}) {
  const Icon = tone === 'destructive' ? CircleAlert : Info
  return (
    <div
      role={tone === 'destructive' ? 'alert' : 'status'}
      className={cn(
        'flex items-start gap-3 rounded-lg border bg-popover p-4 text-popover-foreground',
        tone === 'destructive' ? 'border-destructive bg-destructive/10' : 'border-input',
        className,
      )}
    >
      <Icon className={cn('mt-0.5 size-4 flex-none', tone === 'destructive' ? 'text-destructive' : 'text-primary')} aria-hidden="true" />
      <div className="grid min-w-0 flex-1 gap-0.5">
        <p className="text-sm font-medium">{title}</p>
        {children ? <div className="text-sm text-muted-foreground">{children}</div> : null}
      </div>
      {action}
    </div>
  )
}
