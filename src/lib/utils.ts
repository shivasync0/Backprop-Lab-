/**
 * Shared utility functions.
 * Additional helpers are added alongside the features that need them.
 */

/**
 * Formats a Date object as a YYYY-MM-DD string (UTC).
 */
export function formatDate(date: Date): string {
  return date.toISOString().split('T')[0] ?? ''
}

/**
 * Returns today's date as a YYYY-MM-DD string (UTC).
 */
export function todayUTC(): string {
  return formatDate(new Date())
}

/**
 * Lightweight class-name joiner — no dependency required.
 * Replace with `clsx` or `tailwind-merge` when needed.
 */
export function cn(...classes: (string | undefined | null | false)[]): string {
  return classes.filter(Boolean).join(' ')
}
