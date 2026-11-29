import { forwardRef, type ButtonHTMLAttributes } from 'react'
import { cn } from '@/lib/utils'

export type ButtonVariant = 'primary' | 'secondary' | 'danger'
export type ButtonSize = 'sm' | 'md' | 'lg'

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  size?: ButtonSize
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary: 'bg-yellow text-on-yellow',
  secondary: 'bg-paper text-ink',
  danger: 'bg-red text-on-red',
}

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'min-h-[44px] min-w-[44px] px-3 py-2 text-sm',
  md: 'min-h-[44px] min-w-[44px] px-5 py-2.5 text-base',
  lg: 'min-h-[44px] min-w-[44px] px-7 py-3.5 text-lg',
}

/**
 * Neo-brutalist button with 3px border, hard 6px offset shadow,
 * 80ms press translation, and 4px blue focus ring.
 */
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    variant = 'primary',
    size = 'md',
    type = 'button',
    disabled = false,
    className,
    children,
    ...props
  },
  ref
) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled}
      className={cn(
        'focus-ring inline-flex items-center justify-center gap-2 rounded-none border-3 border-border font-heading font-bold uppercase tracking-heading shadow-hard',
        VARIANT_CLASSES[variant],
        SIZE_CLASSES[size],
        disabled
          ? 'cursor-not-allowed opacity-50'
          : 'transition-interact cursor-pointer hover:translate-x-[3px] hover:translate-y-[3px] hover:shadow-hard-sm active:translate-x-[6px] active:translate-y-[6px] active:shadow-none',
        className
      )}
      {...props}
    >
      {children}
    </button>
  )
})
