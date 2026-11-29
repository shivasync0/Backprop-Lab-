'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Tag } from '@/components/ui'
import { cn } from '@/lib/utils'

const PRESETS: Array<{ label: string; logits: [number, number, number] }> = [
  { label: 'PEAKED [2.0, 1.0, 0.1]', logits: [2.0, 1.0, 0.1] },
  { label: 'UNIFORM [1.0, 1.0, 1.0]', logits: [1.0, 1.0, 1.0] },
  { label: 'LARGE SCALE [1000, 1001, 999]', logits: [1000, 1001, 999] },
]

function stableSoftmax(logits: [number, number, number]): [number, number, number] {
  const maxVal = Math.max(...logits)
  const exps = logits.map((z) => Math.exp(z - maxVal))
  const sum = exps[0] + exps[1] + exps[2]
  return [exps[0] / sum, exps[1] / sum, exps[2] / sum]
}

export function LiveDemoFormula() {
  const [logits, setLogits] = useState<[number, number, number]>([2.0, 1.0, 0.1])
  const probs = stableSoftmax(logits)
  const crossEntropy = -Math.log(Math.max(probs[0], 1e-12))

  return (
    <div
      data-testid="landing-live-demo"
      className="grid grid-cols-12 border-t-3 border-border bg-paper"
    >
      {/* Left: Interactive logits & stable softmax output */}
      <div className="col-span-12 space-y-5 border-b-3 border-border p-4 sm:p-6 lg:col-span-7 lg:border-b-0 lg:border-r-3 lg:p-8">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <Tag variant="read">LIVE DEMO</Tag>
            <span className="font-mono text-label font-bold uppercase text-ink">
              SOFTMAX // NUMERICALLY STABLE
            </span>
          </div>
          <span className="font-mono text-label uppercase text-ink">MAX-SUBTRACTED</span>
        </div>

        <div className="rounded-none border-3 border-border bg-[#FFFFFF] p-4 font-mono text-sm font-bold text-[#000000]">
          <p>
            softmax(z)<sub>i</sub> = exp(z<sub>i</sub> - max(z)) / sum<sub>j</sub> exp(z<sub>j</sub>{' '}
            - max(z))
          </p>
        </div>

        <div className="flex flex-wrap gap-2" role="group" aria-label="Softmax demo presets">
          {PRESETS.map((preset) => {
            const isSelected =
              logits[0] === preset.logits[0] &&
              logits[1] === preset.logits[1] &&
              logits[2] === preset.logits[2]
            return (
              <button
                key={preset.label}
                type="button"
                aria-pressed={isSelected}
                onClick={() => setLogits(preset.logits)}
                className={cn(
                  'transition-interact focus-ring min-h-[44px] cursor-pointer rounded-none border-3 border-border px-3 py-2 font-mono text-label font-bold uppercase',
                  isSelected
                    ? 'bg-yellow text-on-yellow shadow-hard-sm'
                    : 'bg-paper text-ink hover:translate-x-[2px] hover:translate-y-[2px]'
                )}
              >
                {preset.label}
              </button>
            )
          })}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {probs.map((p, idx) => (
            <div key={idx} className="rounded-none border-3 border-border bg-paper p-3">
              <div className="flex items-center justify-between font-mono text-label font-bold uppercase text-ink">
                <span>P(Y={idx})</span>
                <span>{(p * 100).toFixed(1)}%</span>
              </div>
              <div className="mt-2 h-3 w-full rounded-none border-2 border-border bg-paper">
                <div
                  className="h-full bg-blue transition-[width] duration-150 motion-reduce:transition-none"
                  style={{ width: `${Math.round(p * 100)}%` }}
                />
              </div>
              <p className="mt-2 font-mono text-label uppercase text-ink">
                LOGIT Z{idx}: {logits[idx]}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Right: NumPy snippet + Cross-Entropy link */}
      <div className="col-span-12 flex flex-col justify-between gap-5 p-4 sm:p-6 lg:col-span-5 lg:p-8">
        <div className="space-y-4">
          <span className="font-mono text-label font-bold uppercase text-ink">
            NUMPY EQUIVALENT + NLL LOSS
          </span>
          <pre className="overflow-x-auto rounded-none border-3 border-border bg-band p-4 font-mono text-xs leading-relaxed text-on-band">
            <code>{`z = np.array([${logits.join(', ')}])
z_shift = z - np.max(z)
probs = np.exp(z_shift) / np.sum(np.exp(z_shift))
# probs = [${probs.map((p) => p.toFixed(4)).join(', ')}]`}</code>
          </pre>
          <p className="max-w-prose font-serif text-prose text-ink">
            Subtracting <code>max(z)</code> prevents <code>exp(1001)</code> overflow while keeping
            the exact same distribution. Target <code>y=0</code> cross-entropy loss here is{' '}
            <strong>{crossEntropy.toFixed(4)} nats</strong>.
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <Link
            href="/learn/probability-and-entropy/softmax"
            className="transition-interact focus-ring inline-flex min-h-[44px] items-center justify-center rounded-none border-3 border-border bg-yellow px-4 py-2 font-heading text-sm font-bold uppercase tracking-heading text-on-yellow shadow-hard-sm hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-none"
          >
            RUN FULL SOFTMAX LAB →
          </Link>
        </div>
      </div>
    </div>
  )
}
