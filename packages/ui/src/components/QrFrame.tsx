import type { ReactNode } from 'react'
import { cn } from '../lib/cn.ts'

// Level 3 component: wood frame around a white plate, as the identity guide asks for the QR.
export function QrFrame({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn('wood inline-flex rounded-lg p-2', className)}>
      <div className="rounded-md bg-white p-2">{children}</div>
    </div>
  )
}
