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
  sm: 'min-h-[44px] min-w-[44px] px-3 py-2 text-base',
  md: 'min-h-[44px] min-w-[44px] px-5 py-2.5 text-lg',
  lg: 'min-h-[44px] min-w-[44px] px-7 py-3 text-xl',
}

/**
 * Hand-drawn notebook button: marker-filled, wobbly 2px pen-ink border,
 * 1deg wiggle on hover, 2px pressed sink, and 3px pen-blue focus ring.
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
        'focus-ring inline-flex items-center justify-center gap-2 rounded-wobbly-sm border-2 border-border font-hand font-bold tracking-label shadow-hard',
        VARIANT_CLASSES[variant],
        SIZE_CLASSES[size],
        disabled
          ? 'cursor-not-allowed opacity-50 shadow-none'
          : 'transition-interact cursor-pointer hover:rotate-1 hover:shadow-hard-sm active:translate-x-[2px] active:translate-y-[2px] active:rotate-0 active:shadow-none',
        className
      )}
      {...props}
    >
      {children}
    </button>
  )
})
