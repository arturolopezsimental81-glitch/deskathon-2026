import { cva, type VariantProps } from 'class-variance-authority'
import type { ButtonHTMLAttributes } from 'react'
import { cn } from '../lib/cn.ts'

// Level 2 primitive. `primary` is the only element that uses the action color: one per screen or card.
export const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 font-semibold transition-[background-color,opacity,transform] duration-200 ease-zene disabled:cursor-not-allowed disabled:opacity-45 active:translate-y-px',
  {
    variants: {
      variant: {
        primary: 'rounded-md bg-primary text-primary-foreground hover:brightness-110',
        link: 'rounded-sm text-link underline-offset-4 hover:underline',
      },
      size: {
        md: 'min-h-11 px-4 text-body',
        lg: 'min-h-13 w-full px-5 text-body',
        inline: 'min-h-11 px-1 text-body',
      },
    },
    compoundVariants: [{ variant: 'link', size: 'md', class: 'px-1' }],
    defaultVariants: { variant: 'primary', size: 'md' },
  },
)

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & VariantProps<typeof buttonVariants>

export function Button({ className, variant, size, type = 'button', ...props }: ButtonProps) {
  return <button type={type} className={cn(buttonVariants({ variant, size }), className)} {...props} />
}
