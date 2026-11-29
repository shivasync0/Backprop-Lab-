import type { HTMLAttributes } from 'react'
import { cn } from '@/lib/utils'

export type TagVariant = 'default' | 'read' | 'practiced' | 'mastered' | 'overdue'

export interface TagProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: TagVariant
}

const VARIANT_CLASSES: Record<TagVariant, string> = {
  default: 'bg-paper text-ink',
  read: 'bg-yellow text-on-yellow',
  practiced: 'bg-blue text-on-blue',
  mastered: 'bg-green text-on-green',
  overdue: 'bg-red text-on-red',
}

/**
 * Tier 1 CSS hand-drawn metadata tag and learning-state badge.
 */
export function Tag({ variant = 'default', className, children, ...props }: TagProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 whitespace-nowrap rounded-wobbly-sm border-2 border-border px-2.5 py-0.5 font-hand text-label font-bold',
        VARIANT_CLASSES[variant],
        className
      )}
      {...props}
    >
      {children}
    </span>
  )
}
