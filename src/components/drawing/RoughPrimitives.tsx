'use client'

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import rough from 'roughjs'
import { cn } from '@/lib/utils'

export const MAX_ROUGH_SHAPES_PER_PAGE = 40

/**
 * Deterministic 31-bit FNV-1a seed from a stable component ID so SSR and client
 * produce identical roughjs SVG paths with zero hydration mismatch.
 */
export function hashSeed(id: string): number {
  let hash = 2166136261
  for (let i = 0; i < id.length; i += 1) {
    hash ^= id.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }
  return (hash >>> 0) % 2147483647 || 1
}

interface RoughBudgetTracker {
  claim: (id: string) => boolean
}

const RoughBudgetContext = createContext<RoughBudgetTracker | null>(null)

export function RoughShapeBudgetProvider({
  children,
  limit = MAX_ROUGH_SHAPES_PER_PAGE,
}: {
  children: ReactNode
  limit?: number
}) {
  const claimedRef = useRef<Set<string>>(new Set())
  const tracker = useMemo<RoughBudgetTracker>(
    () => ({
      claim: (id: string) => {
        if (claimedRef.current.has(id)) return true
        if (claimedRef.current.size >= limit) return false
        claimedRef.current.add(id)
        return true
      },
    }),
    [limit]
  )

  return <RoughBudgetContext.Provider value={tracker}>{children}</RoughBudgetContext.Provider>
}

function useRoughAllowed(id: string): boolean {
  const ctx = useContext(RoughBudgetContext)
  return useMemo(() => {
    if (!ctx) return true
    return ctx.claim(id)
  }, [ctx, id])
}

interface PathDescriptor {
  d: string
  stroke: string
  strokeWidth: number
  fill?: string
}

function drawableToPaths(
  generator: ReturnType<typeof rough.generator>,
  drawable: ReturnType<ReturnType<typeof rough.generator>['rectangle']>,
  fallbackStroke: string
): PathDescriptor[] {
  const ops = generator.toPaths(drawable)
  return ops.map((op) => ({
    d: op.d,
    stroke: op.stroke && op.stroke !== 'none' ? op.stroke : fallbackStroke,
    strokeWidth: op.strokeWidth ?? 2,
    fill: op.fill && op.fill !== 'none' ? op.fill : 'none',
  }))
}

export interface RoughBoxProps {
  id: string
  children: ReactNode
  className?: string
  stroke?: string
  strokeWidth?: number
  roughness?: number
  fill?: string
  fillStyle?: 'hachure' | 'solid' | 'zigzag' | 'cross-hatch'
}

export function RoughBox({
  id,
  children,
  className,
  stroke = 'currentColor',
  strokeWidth = 2,
  roughness = 1.15,
  fill,
  fillStyle = 'hachure',
}: RoughBoxProps) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  // Fixed initial dimensions so SSR and client initial DOM match identically (no hydration mismatch)
  const [size, setSize] = useState<{ w: number; h: number }>({ w: 320, h: 120 })
  const allowed = useRoughAllowed(`box:${id}`)

  useEffect(() => {
    const el = containerRef.current
    if (!el || typeof ResizeObserver === 'undefined' || !allowed) return

    const update = () => {
      const rect = el.getBoundingClientRect()
      const nextW = Math.max(24, Math.round(rect.width))
      const nextH = Math.max(24, Math.round(rect.height))
      setSize((prev) => (prev.w === nextW && prev.h === nextH ? prev : { w: nextW, h: nextH }))
    }

    update()
    const observer = new ResizeObserver(update)
    observer.observe(el)
    return () => observer.disconnect()
  }, [allowed])

  const paths = useMemo(() => {
    if (!allowed) return []
    const gen = rough.generator()
    const seed = hashSeed(id)
    const pad = 3
    const rect = gen.rectangle(
      pad,
      pad,
      Math.max(8, size.w - pad * 2),
      Math.max(8, size.h - pad * 2),
      {
        seed,
        stroke,
        strokeWidth,
        roughness,
        bowing: 1.1,
        ...(fill ? { fill, fillStyle, hachureGap: 6 } : {}),
      }
    )
    return drawableToPaths(gen, rect, stroke)
  }, [allowed, id, size.w, size.h, stroke, strokeWidth, roughness, fill, fillStyle])

  return (
    <div
      ref={containerRef}
      data-rough-id={id}
      data-rough-fallback={allowed ? undefined : 'tier1'}
      className={cn('relative', !allowed && 'notebook-wobbly bg-paper', className)}
    >
      {allowed && (
        <svg
          aria-hidden="true"
          viewBox={`0 0 ${size.w} ${size.h}`}
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 h-full w-full overflow-visible"
        >
          {paths.map((p, idx) => (
            <path
              key={idx}
              d={p.d}
              stroke={p.stroke}
              strokeWidth={p.strokeWidth}
              fill={p.fill ?? 'none'}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ))}
        </svg>
      )}
      <div className="relative z-10">{children}</div>
    </div>
  )
}

export interface RoughUnderlineProps {
  id: string
  width?: number
  stroke?: string
  strokeWidth?: number
  animate?: boolean
  className?: string
}

export function RoughUnderline({
  id,
  width = 220,
  stroke = 'currentColor',
  strokeWidth = 3,
  animate = false,
  className,
}: RoughUnderlineProps) {
  const allowed = useRoughAllowed(`underline:${id}`)

  const paths = useMemo(() => {
    if (!allowed) return []
    const gen = rough.generator()
    const line = gen.line(2, 8, Math.max(24, width - 2), 6, {
      seed: hashSeed(id),
      stroke,
      strokeWidth,
      roughness: 1.3,
    })
    return drawableToPaths(gen, line, stroke)
  }, [allowed, id, width, stroke, strokeWidth])

  if (!allowed) {
    return (
      <span
        aria-hidden="true"
        className={cn('block h-[3px] w-full bg-current opacity-80', className)}
      />
    )
  }

  return (
    <svg
      aria-hidden="true"
      viewBox={`0 0 ${width} 14`}
      preserveAspectRatio="none"
      className={cn('pointer-events-none block h-3.5 w-full overflow-visible', className)}
    >
      {paths.map((p, idx) => (
        <path
          key={idx}
          d={p.d}
          stroke={p.stroke}
          strokeWidth={p.strokeWidth}
          fill="none"
          strokeLinecap="round"
          className={animate ? 'animate-draw' : undefined}
        />
      ))}
    </svg>
  )
}

export interface RoughArrowProps {
  id: string
  width?: number
  height?: number
  stroke?: string
  strokeWidth?: number
  className?: string
}

export function RoughArrow({
  id,
  width = 64,
  height = 24,
  stroke = 'currentColor',
  strokeWidth = 2,
  className,
}: RoughArrowProps) {
  const allowed = useRoughAllowed(`arrow:${id}`)

  const paths = useMemo(() => {
    if (!allowed) return []
    const gen = rough.generator()
    const seed = hashSeed(id)
    const y = Math.round(height / 2)
    const shaft = gen.line(4, y, width - 8, y, { seed, stroke, strokeWidth, roughness: 1.1 })
    const head1 = gen.line(width - 14, y - 6, width - 4, y, {
      seed: seed + 1,
      stroke,
      strokeWidth,
      roughness: 0.9,
    })
    const head2 = gen.line(width - 14, y + 6, width - 4, y, {
      seed: seed + 2,
      stroke,
      strokeWidth,
      roughness: 0.9,
    })
    return [
      ...drawableToPaths(gen, shaft, stroke),
      ...drawableToPaths(gen, head1, stroke),
      ...drawableToPaths(gen, head2, stroke),
    ]
  }, [allowed, id, width, height, stroke, strokeWidth])

  return (
    <svg
      aria-hidden="true"
      viewBox={`0 0 ${width} ${height}`}
      className={cn('pointer-events-none inline-block shrink-0 overflow-visible', className)}
    >
      {paths.map((p, idx) => (
        <path
          key={idx}
          d={p.d}
          stroke={p.stroke}
          strokeWidth={p.strokeWidth}
          fill="none"
          strokeLinecap="round"
        />
      ))}
    </svg>
  )
}

export interface RoughCheckboxProps {
  id: string
  checked: boolean
  stroke?: string
  checkColor?: string
  size?: number
  className?: string
}

export function RoughCheckbox({
  id,
  checked,
  stroke = 'currentColor',
  checkColor = 'var(--color-green)',
  size = 24,
  className,
}: RoughCheckboxProps) {
  const allowed = useRoughAllowed(`checkbox:${id}`)

  const boxPaths = useMemo(() => {
    if (!allowed) return []
    const gen = rough.generator()
    const rect = gen.rectangle(2, 2, size - 4, size - 4, {
      seed: hashSeed(id),
      stroke,
      strokeWidth: 2,
      roughness: 1.0,
    })
    return drawableToPaths(gen, rect, stroke)
  }, [allowed, id, size, stroke])

  const checkPaths = useMemo(() => {
    if (!checked || !allowed) return []
    const gen = rough.generator()
    const seed = hashSeed(`${id}:check`)
    const l1 = gen.line(5, Math.round(size * 0.54), Math.round(size * 0.42), size - 5, {
      seed,
      stroke: checkColor,
      strokeWidth: 2.5,
      roughness: 0.9,
    })
    const l2 = gen.line(Math.round(size * 0.42), size - 5, size - 4, 5, {
      seed: seed + 1,
      stroke: checkColor,
      strokeWidth: 2.5,
      roughness: 0.9,
    })
    return [...drawableToPaths(gen, l1, checkColor), ...drawableToPaths(gen, l2, checkColor)]
  }, [checked, allowed, id, size, checkColor])

  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      className={cn('pointer-events-none inline-block shrink-0 overflow-visible', className)}
    >
      {boxPaths.map((p, idx) => (
        <path
          key={`b-${idx}`}
          d={p.d}
          stroke={p.stroke}
          strokeWidth={p.strokeWidth}
          fill="none"
          strokeLinecap="round"
        />
      ))}
      {checkPaths.map((p, idx) => (
        <path
          key={`c-${idx}`}
          d={p.d}
          stroke={p.stroke}
          strokeWidth={p.strokeWidth}
          fill="none"
          strokeLinecap="round"
        />
      ))}
    </svg>
  )
}
