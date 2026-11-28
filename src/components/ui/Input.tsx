import { forwardRef, useId, type InputHTMLAttributes } from 'react'
import { cn } from '@/lib/utils'

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string
  hint?: string
  error?: string
  containerClassName?: string
}

/**
 * Heavy bottom-border neo-brutalist text input with a 4px solid blue focus
 * outline offset by 2px and high-contrast error badge.
 */
export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  {
    label,
    hint,
    error,
    id,
    disabled = false,
    className,
    containerClassName,
    'aria-describedby': ariaDescribedBy,
    ...props
  },
  ref
) {
  const generatedId = useId()
  const inputId = id ?? generatedId
  const hintId = `${inputId}-hint`
  const errorId = `${inputId}-error`

  const describedBy =
    [ariaDescribedBy, hint ? hintId : undefined, error ? errorId : undefined]
      .filter(Boolean)
      .join(' ') || undefined

  return (
    <div className={cn('w-full space-y-2', containerClassName)}>
      {label && (
        <label
          htmlFor={inputId}
          className="block font-mono text-label font-bold uppercase text-ink"
        >
          {label}
        </label>
      )}

      <input
        ref={ref}
        id={inputId}
        disabled={disabled}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={cn(
          'w-full rounded-none border-0 border-b-4 bg-paper px-3 py-2.5 font-mono text-base text-ink placeholder:text-ink placeholder:opacity-65',
          'focus:outline focus:outline-4 focus:outline-offset-2 focus:outline-blue',
          error ? 'border-b-red focus:border-b-red' : 'border-b-border focus:border-b-blue',
          disabled && 'cursor-not-allowed opacity-50',
          className
        )}
        {...props}
      />

      {hint && !error && (
        <p id={hintId} className="font-mono text-label uppercase text-ink">
          {hint}
        </p>
      )}

      {error && (
        <p
          id={errorId}
          role="alert"
          className="inline-block rounded-none border-3 border-border bg-red px-2.5 py-1 font-mono text-label font-bold uppercase text-on-red"
        >
          {error}
        </p>
      )}
    </div>
  )
})
