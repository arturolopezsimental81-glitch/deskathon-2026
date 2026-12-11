import { useId, type FormEvent } from 'react'
import { cn } from '../lib/cn.ts'
import { Button } from './Button.tsx'

export interface PromptBoxProps {
  value: string
  onChange: (value: string) => void
  onSubmit: (value: string) => void
  /** Called by the dictate button. The host decides how to listen (Web Speech API on the web). */
  onDictate?: () => void
  dictating?: boolean
  disabled?: boolean
  disabledReason?: string
  label?: string
  placeholder?: string
  submitLabel?: string
  maxLength?: number
  className?: string
}

const PROMPT_MAX_LENGTH = 500

// Level 2 primitive: the scene request. It never sends on its own: examples fill it, the person submits.
export function PromptBox({
  value,
  onChange,
  onSubmit,
  onDictate,
  dictating = false,
  disabled = false,
  disabledReason,
  label = '¿Qué lugar quieres mostrar?',
  placeholder = 'Un templo maya con su plaza, un altar al centro y una estela junto a la escalera',
  submitLabel = 'Crear escena',
  maxLength = PROMPT_MAX_LENGTH,
  className,
}: PromptBoxProps) {
  const id = useId()
  const canSubmit = !disabled && value.trim().length >= 3
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (canSubmit) onSubmit(value.trim())
  }

  return (
    <form onSubmit={submit} className={cn('grid gap-3', className)} aria-busy={disabled}>
      <label htmlFor={id} className="text-body font-semibold">
        {label}
      </label>
      {/* The field boundary uses ink-muted, not border: controls need 3:1 against the page (WCAG 1.4.11). */}
      <div className="rounded-lg border border-muted-foreground bg-card focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ring">
        <textarea
          id={id}
          value={value}
          maxLength={maxLength}
          disabled={disabled}
          placeholder={placeholder}
          onChange={(e) => onChange(e.target.value)}
          rows={3}
          className="block w-full resize-none bg-transparent px-4 pt-3 text-[16px] leading-6 text-foreground outline-none placeholder:text-muted-foreground disabled:opacity-60 md:text-body"
        />
        <div className="flex items-center justify-between gap-3 px-2 pb-2">
          {onDictate ? (
            <Button variant="link" onClick={onDictate} disabled={disabled} aria-pressed={dictating}>
              {dictating ? 'Escuchando…' : 'Dictar'}
            </Button>
          ) : (
            <span />
          )}
          <Button type="submit" disabled={!canSubmit}>
            {submitLabel}
          </Button>
        </div>
      </div>
      {disabled && disabledReason ? <p className="text-small text-muted-foreground">{disabledReason}</p> : null}
    </form>
  )
}
