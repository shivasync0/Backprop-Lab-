import { forwardRef, useId, type InputHTMLAttributes } from 'react'
import { cn } from '@/lib/utils'

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string
  hint?: string
  error?: string
  containerClassName?: string
}

/**
 * Pen-underline notebook input with a 3px solid pen-blue focus ring offset 2px
 * and red-pencil error state.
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
        <label htmlFor={inputId} className="block font-hand text-label font-bold text-ink">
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
          'min-h-[44px] w-full rounded-none border-0 border-b-3 bg-transparent px-3 py-2 font-mono text-base text-ink placeholder:text-pencil',
          'focus:outline focus:outline-[3px] focus:outline-offset-2 focus:outline-blue',
          error ? 'border-b-red focus:border-b-red' : 'border-b-border focus:border-b-blue',
          disabled && 'cursor-not-allowed opacity-50',
          className
        )}
        {...props}
      />

      {hint && !error && (
        <p id={hintId} className="font-hand text-label text-pencil">
          {hint}
        </p>
      )}

      {error && (
        <p
          id={errorId}
          role="alert"
          className="inline-block rounded-wobbly-sm border-2 border-border bg-red px-2.5 py-1 font-hand text-label font-bold text-on-red"
        >
          {error}
        </p>
      )}
    </div>
  )
})
