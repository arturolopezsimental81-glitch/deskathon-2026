import { cn } from '../lib/cn.ts'

// Level 2 primitive. PROVISIONAL drawing of the three balanced stones: replace the paths with the team's
// zene-isotipo-*.svg files when they are in the repo. Colors come from the logo-1..3 tokens.
const FACETED = [
  ['8,40 14,33 34,32 41,37 37,43 12,44', 'var(--zene-logo-1)'],
  ['8,40 12,44 37,43 41,37 38,41 13,42', 'var(--zene-logo-2)'],
  ['14,33 22,31 34,32 28,34', 'var(--zene-logo-3)'],
  ['13,27 18,21 31,21 36,25 32,30 16,31', 'var(--zene-logo-1)'],
  ['13,27 16,31 32,30 36,25 33,28 17,29', 'var(--zene-logo-2)'],
  ['18,21 25,20 31,21 26,23', 'var(--zene-logo-3)'],
  ['18,15 22,10 28,10 31,13 28,17 20,18', 'var(--zene-logo-1)'],
  ['18,15 20,18 28,17 31,13 29,15 21,16', 'var(--zene-logo-2)'],
  ['22,10 25,9 28,10 25,12', 'var(--zene-logo-3)'],
] as const

const SIMPLE_MAX_PX = 24

export function Isotype({ size = 32, className }: { size?: number; className?: string }) {
  if (size <= SIMPLE_MAX_PX) {
    return (
      <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" className={cn('flex-none', className)}>
        <g fill="var(--zene-logo-2)">
          <rect x="3" y="17" width="18" height="5" rx="2.5" />
          <rect x="6" y="10.5" width="12" height="5" rx="2.5" />
          <rect x="8.5" y="4" width="7" height="5" rx="2.5" />
        </g>
      </svg>
    )
  }
  return (
    <svg viewBox="0 0 48 48" width={size} height={size} aria-hidden="true" className={cn('flex-none', className)}>
      {FACETED.map(([points, fill]) => (
        <polygon key={points} points={points} fill={fill} />
      ))}
    </svg>
  )
}

/** Isotype plus the lowercase wordmark. */
export function Logo({ size = 32, className }: { size?: number; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-2', className)}>
      <Isotype size={size} />
      <span className="text-wordmark lowercase">zene</span>
    </span>
  )
}
