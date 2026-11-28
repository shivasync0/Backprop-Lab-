import { cn } from '@/lib/utils'

const DEFAULT_TICKER_ITEMS = [
  'SOFTMAX P(I) = EXP(Z_I) / SUM(EXP(Z_J))',
  'SCALED DOT-PRODUCT ATTENTION',
  'CROSS-ENTROPY LOSS H(P, Q)',
  'LAYER NORMALIZATION',
  'ROTARY POSITION EMBEDDING (ROPE)',
  'BELLMAN OPTIMALITY V*(S)',
  'TD(0) PREDICTION ERROR',
  'PPO CLIPPED SURROGATE L_CLIP',
  'KL DIVERGENCE D_KL(P || Q)',
  'REINFORCE POLICY GRADIENT',
]

export interface FormulaMarqueeProps {
  items?: string[]
  className?: string
}

/**
 * Horizontal formula ticker strip in uppercase JetBrains Mono.
 * Automatically pauses and wraps cleanly under prefers-reduced-motion.
 */
export function FormulaMarquee({ items = DEFAULT_TICKER_ITEMS, className }: FormulaMarqueeProps) {
  return (
    <div
      aria-label="Formula ticker"
      data-testid="formula-marquee"
      className={cn(
        'marquee-container w-full overflow-hidden border-b-3 border-border bg-yellow py-2.5 text-on-yellow',
        className
      )}
    >
      <div className="marquee-track">
        <ul className="flex shrink-0 flex-nowrap items-center gap-x-6 gap-y-2 px-3 motion-reduce:shrink motion-reduce:flex-wrap">
          {items.map((item, idx) => (
            <li
              key={`primary-${idx}`}
              className="flex items-center gap-3 whitespace-nowrap font-mono text-label font-bold uppercase"
            >
              <span aria-hidden="true">■</span>
              <span>{item}</span>
            </li>
          ))}
        </ul>

        <ul
          aria-hidden="true"
          className="flex shrink-0 items-center gap-6 px-3 motion-reduce:hidden"
        >
          {items.map((item, idx) => (
            <li
              key={`clone-${idx}`}
              className="flex items-center gap-3 whitespace-nowrap font-mono text-label font-bold uppercase"
            >
              <span>■</span>
              <span>{item}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
