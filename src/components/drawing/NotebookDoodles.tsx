import { cn } from '@/lib/utils'

export interface DoodleProps {
  className?: string
  title?: string
}

/** 1. Hand-drawn directional arrow */
export function DoodleArrow({ className }: DoodleProps) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 64 24"
      fill="none"
      className={cn('h-6 w-16 text-ink', className)}
    >
      <path
        d="M3 13 C18 11, 36 14, 57 12 M47 5 C52 8, 56 10, 59 12 C55 15, 51 17, 46 20"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

/** 2. Hand-drawn loop arrow (spaced-repetition cycle) */
export function DoodleLoopArrow({ className }: DoodleProps) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 48 48"
      fill="none"
      className={cn('h-10 w-10 text-ink', className)}
    >
      <path
        d="M11 22 C11 12, 22 8, 31 12 C39 16, 40 27, 34 34 C28 40, 17 39, 13 31 M9 16 L11 24 L18 20"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

/** 3. Hand-drawn star (mastery celebration) */
export function DoodleStar({ className }: DoodleProps) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 32 32"
      fill="none"
      className={cn('h-6 w-6 text-yellow', className)}
    >
      <path
        d="M16 3 L19.5 11.5 L28.5 12.2 L21.5 18 L23.8 27 L16 22.2 L8.2 27 L10.5 18 L3.5 12.2 L12.5 11.5 Z"
        fill="currentColor"
        stroke="var(--color-border)"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    </svg>
  )
}

/** 4. Circled highlight ellipse */
export function DoodleCircledHighlight({ className }: DoodleProps) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 180 56"
      fill="none"
      preserveAspectRatio="none"
      className={cn('pointer-events-none h-full w-full text-yellow', className)}
    >
      <path
        d="M14 32 C10 14, 62 6, 114 9 C160 12, 174 28, 165 40 C154 51, 86 52, 34 46 C12 43, 12 24, 30 16"
        stroke="currentColor"
        strokeWidth="3.5"
        strokeLinecap="round"
      />
    </svg>
  )
}

/** 5. Margin curly bracket */
export function DoodleBracket({ className }: DoodleProps) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 80"
      fill="none"
      className={cn('h-20 w-6 text-pencil', className)}
    >
      <path
        d="M18 4 C10 5, 11 16, 11 28 C11 36, 7 39, 4 40 C8 42, 11 45, 11 53 C11 65, 10 75, 18 76"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

/** 6. Notebook margin spiral */
export function DoodleSpiral({ className }: DoodleProps) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 40 40"
      fill="none"
      className={cn('h-8 w-8 text-pencil', className)}
    >
      <path
        d="M20 20 C20 17, 24 17, 24 20 C24 25, 16 26, 15 20 C14 13, 25 11, 29 18 C32 26, 23 34, 14 30 C7 27, 6 15, 13 9"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  )
}

/** 7. Lightbulb hint doodle */
export function DoodleLightbulb({ className }: DoodleProps) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 40 40"
      fill="none"
      className={cn('h-8 w-8 text-ink', className)}
    >
      <path
        d="M20 7 C13 7, 10 13, 12 19 C13.5 23, 16 24, 16 28 L24 28 C24 24, 26.5 23, 28 19 C30 13, 27 7, 20 7 Z M16 32 L24 32 M17 35 L23 35 M20 2 L20 4 M8 8 L10 10 M32 8 L30 10"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

/** 8. Tiny neural network sketch */
export function DoodleNeuralNet({ className }: DoodleProps) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 96 64"
      fill="none"
      className={cn('h-16 w-24 text-ink', className)}
    >
      <path
        d="M20 16 L48 12 M20 16 L48 32 M20 48 L48 32 M20 48 L48 52 M48 12 L76 32 M48 32 L76 32 M48 52 L76 32"
        stroke="var(--color-pencil)"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <circle
        cx="18"
        cy="16"
        r="5"
        fill="var(--color-yellow)"
        stroke="currentColor"
        strokeWidth="2"
      />
      <circle
        cx="18"
        cy="48"
        r="5"
        fill="var(--color-yellow)"
        stroke="currentColor"
        strokeWidth="2"
      />
      <circle
        cx="48"
        cy="12"
        r="5"
        fill="var(--color-blue)"
        stroke="currentColor"
        strokeWidth="2"
      />
      <circle
        cx="48"
        cy="32"
        r="5"
        fill="var(--color-blue)"
        stroke="currentColor"
        strokeWidth="2"
      />
      <circle
        cx="48"
        cy="52"
        r="5"
        fill="var(--color-blue)"
        stroke="currentColor"
        strokeWidth="2"
      />
      <circle
        cx="78"
        cy="32"
        r="6"
        fill="var(--color-green)"
        stroke="currentColor"
        strokeWidth="2"
      />
    </svg>
  )
}

/** 9. Hand-drawn attention matrix grid sketch */
export function DoodleAttentionMatrix({ className }: DoodleProps) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 132 132"
      fill="none"
      className={cn('h-32 w-32 text-ink', className)}
    >
      <rect
        x="14"
        y="14"
        width="24"
        height="24"
        fill="var(--color-green)"
        stroke="currentColor"
        strokeWidth="2"
      />
      <rect
        x="40"
        y="14"
        width="24"
        height="24"
        fill="var(--color-paper)"
        stroke="currentColor"
        strokeWidth="2"
      />
      <rect
        x="66"
        y="14"
        width="24"
        height="24"
        fill="var(--color-paper)"
        stroke="currentColor"
        strokeWidth="2"
      />
      <rect
        x="92"
        y="14"
        width="24"
        height="24"
        fill="var(--color-paper)"
        stroke="currentColor"
        strokeWidth="2"
      />

      <rect
        x="14"
        y="40"
        width="24"
        height="24"
        fill="var(--color-yellow)"
        stroke="currentColor"
        strokeWidth="2"
      />
      <rect
        x="40"
        y="40"
        width="24"
        height="24"
        fill="var(--color-green)"
        stroke="currentColor"
        strokeWidth="2"
      />
      <rect
        x="66"
        y="40"
        width="24"
        height="24"
        fill="var(--color-paper)"
        stroke="currentColor"
        strokeWidth="2"
      />
      <rect
        x="92"
        y="40"
        width="24"
        height="24"
        fill="var(--color-paper)"
        stroke="currentColor"
        strokeWidth="2"
      />

      <rect
        x="14"
        y="66"
        width="24"
        height="24"
        fill="var(--color-paper)"
        stroke="currentColor"
        strokeWidth="2"
      />
      <rect
        x="40"
        y="66"
        width="24"
        height="24"
        fill="var(--color-blue)"
        stroke="currentColor"
        strokeWidth="2"
      />
      <rect
        x="66"
        y="66"
        width="24"
        height="24"
        fill="var(--color-green)"
        stroke="currentColor"
        strokeWidth="2"
      />
      <rect
        x="92"
        y="66"
        width="24"
        height="24"
        fill="var(--color-paper)"
        stroke="currentColor"
        strokeWidth="2"
      />

      <rect
        x="14"
        y="92"
        width="24"
        height="24"
        fill="var(--color-yellow)"
        stroke="currentColor"
        strokeWidth="2"
      />
      <rect
        x="40"
        y="92"
        width="24"
        height="24"
        fill="var(--color-paper)"
        stroke="currentColor"
        strokeWidth="2"
      />
      <rect
        x="66"
        y="92"
        width="24"
        height="24"
        fill="var(--color-blue)"
        stroke="currentColor"
        strokeWidth="2"
      />
      <rect
        x="92"
        y="92"
        width="24"
        height="24"
        fill="var(--color-green)"
        stroke="currentColor"
        strokeWidth="2"
      />
    </svg>
  )
}

/** 10. Masking tape strip */
export function DoodleTapeStrip({ className }: DoodleProps) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 88 24"
      fill="none"
      className={cn('pointer-events-none h-6 w-20 text-yellow', className)}
    >
      <path
        d="M4 4 L84 2 L81 20 L2 22 Z"
        fill="currentColor"
        fillOpacity="0.72"
        stroke="var(--color-border)"
        strokeWidth="1.5"
      />
    </svg>
  )
}

/** 11. Corner-folded sticky note doodle */
export function DoodleStickyNote({ className }: DoodleProps) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 48 48"
      fill="none"
      className={cn('h-10 w-10 text-yellow', className)}
    >
      <path
        d="M6 6 L42 6 L42 32 L32 42 L6 42 Z"
        fill="currentColor"
        stroke="var(--color-border)"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path
        d="M32 42 L32 32 L42 32"
        fill="var(--color-paper)"
        stroke="var(--color-border)"
        strokeWidth="2"
        strokeLinejoin="round"
      />
    </svg>
  )
}

/** 12. Hand-drawn tally marks (up to 5 per group) */
export function DoodleTallyMarks({ count = 5, className }: DoodleProps & { count?: number }) {
  const clamped = Math.max(0, Math.min(5, count))
  const xs = [6, 12, 18, 24]
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 34 28"
      fill="none"
      className={cn('h-7 w-8 text-ink', className)}
    >
      {xs.slice(0, Math.min(4, clamped)).map((x, idx) => (
        <path
          key={x}
          d={`M${x} 4 L${x + (idx % 2 === 0 ? 1 : -1)} 24`}
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
      ))}
      {clamped >= 5 && (
        <path d="M3 21 L29 7" stroke="var(--color-red)" strokeWidth="2.5" strokeLinecap="round" />
      )}
    </svg>
  )
}
