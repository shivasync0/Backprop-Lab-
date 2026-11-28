import type { HTMLAttributes } from 'react'
import { cn } from '@/lib/utils'

export interface SkeletonProps extends HTMLAttributes<HTMLDivElement> {
  label?: string
}

/**
 * Diagonal black-and-paper hazard-stripe placeholder for loading states.
 */
export function Skeleton({ label = 'Loading', className, ...props }: SkeletonProps) {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label={label}
      className={cn('hazard-stripes rounded-none border-3 border-border bg-paper', className)}
      {...props}
    >
      <span className="sr-only">{label}</span>
    </div>
  )
}
