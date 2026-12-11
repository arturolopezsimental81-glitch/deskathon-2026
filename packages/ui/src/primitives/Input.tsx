import { CircleAlert } from 'lucide-react'
import { useId, type InputHTMLAttributes } from 'react'
import { cn } from '../lib/cn.ts'

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string
  hint?: string
  error?: string
}

// Level 2 primitive: 44 px field. Border input-strong (AA), focus border ring with a soft halo,
// error border destructive with an icon message linked by aria-describedby.
export function Input({ label, hint, error, className, id, ...props }: InputProps) {
  const autoId = useId()
  const fieldId = id ?? autoId
  const helpId = `${fieldId}-help`
  return (
    <div className={cn('grid gap-1.5', className)}>
      <label htmlFor={fieldId} className="text-sm font-medium text-foreground">
        {label}
      </label>
      <input
        id={fieldId}
        aria-invalid={error ? true : undefined}
        aria-describedby={hint || error ? helpId : undefined}
        className={cn(
          'h-11 rounded-md border bg-card px-3 text-base text-foreground outline-none transition-[border-color,box-shadow] duration-150 placeholder:text-muted-foreground md:text-sm',
          'focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/25 focus-visible:outline-none',
          error ? 'border-destructive' : 'border-input-strong',
          'disabled:opacity-50',
        )}
        {...props}
      />
      {error ? (
        <p id={helpId} className="flex items-center gap-1.5 text-xs font-medium text-foreground">
          <CircleAlert className="size-3.5 text-destructive" aria-hidden="true" />
          {error}
        </p>
      ) : hint ? (
        <p id={helpId} className="text-xs text-muted-foreground">
          {hint}
        </p>
      ) : null}
    </div>
  )
}
