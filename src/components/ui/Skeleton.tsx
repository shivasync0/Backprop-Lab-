import type { HTMLAttributes } from 'react'
import { cn } from '@/lib/utils'

export interface SkeletonProps extends HTMLAttributes<HTMLDivElement> {
  label?: string
}

/**
 * Pencil-scribble shimmer placeholder with wobbly 2px border.
 */
export function Skeleton({ label = 'Loading', className, ...props }: SkeletonProps) {
  return (
    <div
      role="status"
      aria-label={label}
      aria-busy="true"
      className={cn(
        'hazard-stripes rounded-wobbly-sm border-2 border-border bg-paper',
        className
      )}
      {...props}
    >
      <span className="sr-only">{label}</span>
    </div>
  )
}
