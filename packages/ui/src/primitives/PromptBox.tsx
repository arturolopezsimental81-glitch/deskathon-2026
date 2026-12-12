import { ArrowUp, CircleAlert, Mic } from 'lucide-react'
import { useId, type FormEvent, type KeyboardEvent } from 'react'
import { cn } from '../lib/cn.ts'
import { Button } from './Button.tsx'

export interface PromptBoxProps {
  value: string
  onChange: (value: string) => void
  onSubmit: (value: string) => void
  /** Called by the dictate button. The host decides how to listen (Web Speech API on the web). */
  onDictate?: () => void
  dictating?: boolean
  sending?: boolean
  disabled?: boolean
  error?: string
  label?: string
  placeholder?: string
  sendLabel?: string
  /** Accessible name of the send button when it should say more than `sendLabel` (it keeps the visible text). */
  sendAriaLabel?: string
  /**
   * The send button works with an empty box and sends ''. For a box that does not create anything itself,
   * like the landing's, which hands the text (or nothing) to the creator.
   */
  allowEmpty?: boolean
  maxLength?: number
  /** Texts of the dictate button and the sending note. Spanish by default. */
  labels?: Partial<PromptBoxLabels>
  className?: string
}

export interface PromptBoxLabels {
  dictate: string
  stopDictation: string
  sending: string
}

export const PROMPT_BOX_LABELS: PromptBoxLabels = {
  dictate: 'Dictar',
  stopDictation: 'Detener el dictado',
  sending: 'Enviando a los agentes…',
}

const PROMPT_MAX_LENGTH = 500
const COUNTER_FROM = 400
const MIN_LENGTH = 3

// Level 2 primitive: the scene request. Radius xl, 16 px text, grows up to 8 lines. Enter sends and
// Shift+Enter adds a line. The send button is the only green element and turns on with text.
export function PromptBox({
  value,
  onChange,
  onSubmit,
  onDictate,
  dictating = false,
  sending = false,
  disabled = false,
  error,
  label = 'Tu pedido',
  placeholder = 'Describe un lugar: un templo maya con su plaza, un castillo de cuento…',
  sendLabel = 'Crear escena',
  sendAriaLabel,
  allowEmpty = false,
  maxLength = PROMPT_MAX_LENGTH,
  labels,
  className,
}: PromptBoxProps) {
  const id = useId()
  const l = { ...PROMPT_BOX_LABELS, ...labels }
  const errorId = `${id}-error`
  const canSend = !disabled && !sending && (allowEmpty || value.trim().length >= MIN_LENGTH)
  const submit = (e?: FormEvent) => {
    e?.preventDefault()
    if (canSend) onSubmit(value.trim())
  }
  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault()
      submit()
    }
  }

  return (
    <form onSubmit={submit} aria-busy={sending || undefined} className={cn('grid gap-2', className)}>
      <div
        className={cn(
          'rounded-xl border bg-card transition-[border-color,box-shadow] duration-150 ease-zene focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/25',
          error ? 'border-destructive' : 'border-input-strong',
          disabled && 'opacity-50',
        )}
      >
        <label htmlFor={id} className="sr-only-zene">
          {label}
        </label>
        <textarea
          id={id}
          value={value}
          maxLength={maxLength}
          disabled={disabled || sending}
          placeholder={placeholder}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={onKeyDown}
          rows={2}
          className="field-sizing-content block max-h-[calc(8*1.5rem+1.5rem)] min-h-20 w-full resize-none overflow-y-auto bg-transparent px-4 pt-3 pb-3 text-base text-foreground outline-none placeholder:text-muted-foreground"
        />
        <div className="flex items-center gap-2 px-2 pb-2">
          {onDictate ? (
            <Button variant="ghost" size="icon" onClick={onDictate} disabled={disabled || sending} aria-pressed={dictating} aria-label={dictating ? l.stopDictation : l.dictate}>
              <Mic aria-hidden="true" className={cn(dictating && 'text-primary')} />
            </Button>
          ) : null}
          <span className="ml-auto text-xs text-muted-foreground tabular-nums" aria-live="polite">
            {sending ? l.sending : value.length >= COUNTER_FROM ? `${value.length} / ${maxLength}` : ''}
          </span>
          <Button type="submit" disabled={!canSend} loading={sending} aria-label={sendAriaLabel ?? sendLabel}>
            {sending ? null : <ArrowUp aria-hidden="true" />}
            <span>{sendLabel}</span>
          </Button>
        </div>
      </div>
      {error ? (
        <p id={errorId} className="flex items-center gap-1.5 text-sm text-foreground">
          <CircleAlert className="size-4 text-destructive" aria-hidden="true" />
          {error}
        </p>
      ) : null}
    </form>
  )
}
