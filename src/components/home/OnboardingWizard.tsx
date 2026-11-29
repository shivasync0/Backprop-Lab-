'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { DoodleArrow, DoodleLightbulb } from '@/components/drawing'
import { Button, Card, Tag } from '@/components/ui'
import { cn } from '@/lib/utils'

type Goal = 'llm' | 'rl' | 'both'
type Level = 'new' | 'experienced'

const STORAGE_KEY = 'backprop:onboarding-done'

const RECOMMENDATIONS: Record<
  Goal,
  Record<Level, { id: string; title: string; href: string; reason: string }>
> = {
  llm: {
    new: {
      id: 'softmax',
      title: 'Softmax',
      href: '/learn/probability-and-entropy/softmax',
      reason: 'Start with how logits become probabilities before diving into attention.',
    },
    experienced: {
      id: 'scaled-dot-product-attention',
      title: 'Scaled Dot-Product Attention',
      href: '/learn/attention-mechanisms/scaled-dot-product-attention',
      reason: 'Jump straight into QK^T / sqrt(d_k) scaling and softmax saturation.',
    },
  },
  rl: {
    new: {
      id: 'cross-entropy',
      title: 'Cross-Entropy Loss',
      href: '/learn/probability-and-entropy/cross-entropy',
      reason: 'Build probability and log-loss intuition used across policy gradients.',
    },
    experienced: {
      id: 'cross-entropy',
      title: 'Cross-Entropy Loss',
      href: '/learn/probability-and-entropy/cross-entropy',
      reason: 'Verify log-probability fundamentals before RL policy & KL updates.',
    },
  },
  both: {
    new: {
      id: 'cross-entropy',
      title: 'Cross-Entropy Loss',
      href: '/learn/probability-and-entropy/cross-entropy',
      reason: 'Shared foundation for both LLM next-token loss and RL policy updates.',
    },
    experienced: {
      id: 'scaled-dot-product-attention',
      title: 'Scaled Dot-Product Attention',
      href: '/learn/attention-mechanisms/scaled-dot-product-attention',
      reason: 'Core Transformer mechanism with live NumPy matrix multiplication.',
    },
  },
}

export function OnboardingWizard() {
  const [step, setStep] = useState<1 | 2 | 3>(1)
  const [goal, setGoal] = useState<Goal>('both')
  const [level, setLevel] = useState<Level>('new')
  const [dismissed, setDismissed] = useState(false)

  useEffect(() => {
    try {
      if (window.localStorage.getItem(STORAGE_KEY) === 'true') {
        setDismissed(true)
      }
    } catch {
      // Ignore storage errors
    }
  }, [])

  function handleSkip() {
    setDismissed(true)
    try {
      window.localStorage.setItem(STORAGE_KEY, 'true')
    } catch {
      // Ignore storage errors
    }
  }

  if (dismissed) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
        <p className="font-hand text-label font-bold text-pencil">
          QUICK START COMPLETED OR SKIPPED.
        </p>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => {
            setDismissed(false)
            setStep(1)
          }}
        >
          REOPEN 3-STEP GUIDE
        </Button>
      </div>
    )
  }

  const rec = RECOMMENDATIONS[goal][level]

  return (
    <Card
      taped
      data-testid="onboarding-wizard"
      className="mx-4 my-6 sm:mx-6 lg:mx-8"
      padding="md"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-border pb-3">
        <div className="flex items-center gap-2">
          <DoodleLightbulb className="h-6 w-6 shrink-0" />
          <Tag variant="read">STEP {step} OF 3</Tag>
          <span className="font-hand text-label font-bold text-ink">
            PICK YOUR STUDY PATH
          </span>
        </div>
        <button
          type="button"
          onClick={handleSkip}
          className="focus-ring inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center px-2 font-hand text-label font-bold text-pencil underline underline-offset-4"
        >
          SKIP
        </button>
      </div>

      {step === 1 && (
        <div className="mt-4 space-y-4">
          <h3 className="font-hand text-h3 font-bold text-ink">
            WHAT ARE YOU STUDYING FOR?
          </h3>
          <div className="flex flex-wrap gap-3">
            {(
              [
                { id: 'llm', label: 'LLM MATH' },
                { id: 'rl', label: 'RL MATH' },
                { id: 'both', label: 'BOTH LLM + RL' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                aria-pressed={goal === opt.id}
                onClick={() => {
                  setGoal(opt.id)
                  setStep(2)
                }}
                className={cn(
                  'focus-ring transition-interact min-h-[44px] cursor-pointer rounded-wobbly-sm border-2 border-border px-4 py-2 font-hand text-base font-bold',
                  goal === opt.id
                    ? 'bg-yellow text-on-yellow shadow-hard-sm'
                    : 'bg-paper text-ink hover:rotate-1'
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="mt-4 space-y-4">
          <h3 className="font-hand text-h3 font-bold text-ink">
            HOW COMFORTABLE ARE YOU WITH THE NOTATION?
          </h3>
          <div className="flex flex-wrap gap-3">
            {(
              [
                { id: 'new', label: 'NEW TO THIS (START CLEAR)' },
                { id: 'experienced', label: 'EXPERIENCED (FAST LOOKUP + PROVE IT)' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                aria-pressed={level === opt.id}
                onClick={() => {
                  setLevel(opt.id)
                  setStep(3)
                }}
                className={cn(
                  'focus-ring transition-interact min-h-[44px] cursor-pointer rounded-wobbly-sm border-2 border-border px-4 py-2 font-hand text-base font-bold',
                  level === opt.id
                    ? 'bg-yellow text-on-yellow shadow-hard-sm'
                    : 'bg-paper text-ink hover:rotate-1'
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>
          <Button variant="secondary" size="sm" onClick={() => setStep(1)}>
            ← BACK
          </Button>
        </div>
      )}

      {step === 3 && (
        <div className="mt-4 space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <Tag variant="mastered">RECOMMENDED FIRST FORMULA</Tag>
            <DoodleArrow className="h-5 w-12" />
          </div>
          <h3 className="font-display text-h2 text-ink">{rec.title}</h3>
          <p className="max-w-prose font-serif text-prose text-ink">{rec.reason}</p>
          <div className="flex flex-wrap items-center gap-3">
            <Link
              href={rec.href}
              onClick={handleSkip}
              className="transition-interact focus-ring inline-flex min-h-[44px] items-center justify-center rounded-wobbly-sm border-2 border-border bg-yellow px-5 py-2.5 font-hand text-lg font-bold text-on-yellow shadow-hard hover:rotate-1 hover:shadow-hard-sm"
            >
              OPEN {rec.title.toUpperCase()} →
            </Link>
            <Button variant="secondary" size="sm" onClick={() => setStep(2)}>
              ← CHANGE LEVEL
            </Button>
          </div>
        </div>
      )}
    </Card>
  )
}
