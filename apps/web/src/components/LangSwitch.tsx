// ES / EN switch (RF-UX-12). A labelled group of two toggle buttons with aria-pressed; text only, no
// flags. Changes the language at once, without reloading, and remembers it (LangProvider).

import { cn } from '@zene/ui'
import { LANGS, useLang } from '../lib/i18n.ts'

export function LangSwitch({ className }: { className?: string }) {
  const { lang, setLang, t } = useLang()
  return (
    <div role="group" aria-label={t('lang.label')} className={cn('inline-flex items-center gap-0.5 rounded-md border border-input-strong p-0.5', className)}>
      {LANGS.map((code) => {
        const on = code === lang
        const name = t(code === 'es' ? 'lang.es' : 'lang.en')
        return (
          <button
            key={code}
            type="button"
            lang={code}
            aria-pressed={on}
            aria-label={name}
            title={name}
            onClick={() => setLang(code)}
            className={cn(
              'inline-flex h-10 min-w-10 items-center justify-center rounded-sm px-2 text-[13px] font-medium transition-colors duration-150 ease-zene md:h-8',
              on ? 'bg-secondary text-foreground' : 'text-muted-foreground hover:bg-accent hover:text-foreground',
            )}
          >
            {code.toUpperCase()}
          </button>
        )
      })}
    </div>
  )
}
