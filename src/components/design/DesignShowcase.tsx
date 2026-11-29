'use client'

import { useState } from 'react'
import {
  Button,
  Card,
  Dialog,
  Input,
  ProgressBlock,
  Skeleton,
  Stamp,
  Tabs,
  Tag,
  TallyStreak,
  Toast,
  type ToastVariant,
} from '@/components/ui'
import { DoodleAttentionMatrix, DoodleLightbulb, DoodleStar } from '@/components/drawing'
import { ReadableModeToggle, SectionHeader } from '@/components/layout'
import { ALL_CONTRAST_PAIRS, contrastRatio } from '@/lib/design-tokens'
import { cn } from '@/lib/utils'

type ThemeFilter = 'both' | 'light' | 'dark'
type WidthMode = 'responsive' | 'mobile-360' | 'desktop'

interface ThemeSpecimenProps {
  theme: 'light' | 'dark'
  widthMode: WidthMode
}

function ThemeSpecimen({ theme, widthMode }: ThemeSpecimenProps) {
  const [dialogOpen, setDialogOpen] = useState(false)
  const [liveToast, setLiveToast] = useState<{ variant: ToastVariant; message: string } | null>(
    null
  )
  const [inputValue, setInputValue] = useState('')
  const [pressCount, setPressCount] = useState(0)

  const themePairs = ALL_CONTRAST_PAIRS.filter((pair) => pair.theme === theme)
  const isDark = theme === 'dark'

  const frameClass =
    widthMode === 'mobile-360'
      ? 'mx-auto w-full max-w-[360px]'
      : widthMode === 'desktop'
        ? 'w-full'
        : 'w-full'

  return (
    <section
      aria-label={`${theme} theme showcase`}
      data-testid={`theme-specimen-${theme}`}
      className={cn(isDark ? 'dark' : 'light', frameClass)}
    >
      <div className="rounded-none border-3 border-border bg-paper p-4 text-ink shadow-hard sm:p-6">
        {/* Theme Header */}
        <header className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b-3 border-border pb-4">
          <div>
            <p className="font-mono text-label font-bold uppercase text-ink">
              {isDark ? 'DARK MODE (.dark)' : 'LIGHT MODE (:root)'}
            </p>
            <h2 className="font-heading text-h2 font-bold uppercase tracking-heading text-ink">
              {isDark ? 'INK CANVAS' : 'PAPER CANVAS'}
            </h2>
          </div>
          <div className="flex flex-wrap gap-2">
            <Tag variant={isDark ? 'practiced' : 'read'}>
              {isDark ? 'BORDER #FFFFFF' : 'BORDER #000000'}
            </Tag>
            {widthMode === 'mobile-360' && <Tag variant="default">360PX FRAME</Tag>}
          </div>
        </header>

        <div className="space-y-8">
          {/* 1. Tokens & Contrast Matrix */}
          <div className="space-y-3">
            <h3 className="font-heading text-h3 font-bold uppercase tracking-heading text-ink">
              01. Tokens & WCAG AA Contrast
            </h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {themePairs.slice(0, 6).map((pair) => {
                const ratio = contrastRatio(pair.foreground, pair.background).toFixed(2)
                return (
                  <div
                    key={pair.id}
                    style={{ backgroundColor: pair.background, color: pair.foreground }}
                    className="rounded-none border-3 border-border p-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-label font-bold uppercase">
                        {pair.foregroundName} / {pair.backgroundName}
                      </span>
                      <span className="font-mono text-label font-bold uppercase">{ratio}:1 AA</span>
                    </div>
                    <p className="mt-1 font-mono text-label uppercase">
                      {pair.foreground} ON {pair.background}
                    </p>
                  </div>
                )
              })}
            </div>
          </div>

          {/* 2. Typography */}
          <div className="space-y-3 border-t-3 border-border pt-6">
            <h3 className="font-heading text-h3 font-bold uppercase tracking-heading text-ink">
              02. Typography
            </h3>
            <div className="space-y-3">
              <p className="font-mono text-label font-bold uppercase text-ink">
                LABEL · JETBRAINS MONO 12PX UPPERCASE · TRACKING 0.08EM
              </p>
              <p className="font-heading text-h1 font-bold uppercase tracking-heading text-ink">
                SPACE GROTESK 700
              </p>
              <p className="max-w-prose font-serif text-prose text-ink">
                Source Serif 4 at 18px with 1.65 line-height and 68ch max-width carries every
                plain-English explanation. Softmax turns raw logits into a probability distribution
                whose entries are strictly positive and sum to one.
              </p>
            </div>
          </div>

          {/* 3. Buttons */}
          <div className="space-y-3 border-t-3 border-border pt-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-heading text-h3 font-bold uppercase tracking-heading text-ink">
                03. Buttons
              </h3>
              <span className="font-mono text-label uppercase text-ink">PRESSES: {pressCount}</span>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Button variant="primary" size="md" onClick={() => setPressCount((c) => c + 1)}>
                PRIMARY YELLOW
              </Button>
              <Button variant="secondary" size="md" onClick={() => setPressCount((c) => c + 1)}>
                SECONDARY PAPER
              </Button>
              <Button variant="danger" size="md" onClick={() => setPressCount((c) => c + 1)}>
                DANGER RED
              </Button>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Button variant="primary" size="sm">
                SMALL
              </Button>
              <Button variant="secondary" size="lg">
                LARGE
              </Button>
              <Button variant="primary" disabled>
                DISABLED
              </Button>
            </div>
          </div>

          {/* 4. Cards */}
          <div className="space-y-3 border-t-3 border-border pt-6">
            <h3 className="font-heading text-h3 font-bold uppercase tracking-heading text-ink">
              04. Cards
            </h3>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Card>
                <p className="font-mono text-label uppercase text-ink">STATIC CARD</p>
                <p className="mt-2 font-heading text-lg font-bold uppercase tracking-heading text-ink">
                  BELLMAN EQUATION
                </p>
                <p className="mt-1 font-serif text-prose text-ink">
                  3px solid border, 0px radius, 6px hard shadow.
                </p>
              </Card>
              <Card interactive tabIndex={0}>
                <p className="font-mono text-label uppercase text-ink">INTERACTIVE CARD</p>
                <p className="mt-2 font-heading text-lg font-bold uppercase tracking-heading text-ink">
                  SOFTMAX ATTENTION
                </p>
                <p className="mt-1 font-serif text-prose text-ink">
                  Hover shifts 3px; active presses full 6px.
                </p>
              </Card>
            </div>
          </div>

          {/* 5. Tags */}
          <div className="space-y-3 border-t-3 border-border pt-6">
            <h3 className="font-heading text-h3 font-bold uppercase tracking-heading text-ink">
              05. Tags (Learning States)
            </h3>
            <div className="flex flex-wrap gap-2.5">
              <Tag variant="default">UNREAD</Tag>
              <Tag variant="read">READ</Tag>
              <Tag variant="practiced">PRACTICED</Tag>
              <Tag variant="mastered">MASTERED</Tag>
              <Tag variant="overdue">OVERDUE</Tag>
            </div>
          </div>

          {/* 6. Chunky Folder Tabs */}
          <div className="space-y-3 border-t-3 border-border pt-6">
            <h3 className="font-heading text-h3 font-bold uppercase tracking-heading text-ink">
              06. Folder Tabs
            </h3>
            <Tabs
              ariaLabel={`${theme} formula sections`}
              items={[
                {
                  id: 'equation',
                  label: 'EQUATION',
                  content: (
                    <p className="font-serif text-prose text-ink">
                      Active tab omits its bottom border and overlaps the panel border by 3px.
                    </p>
                  ),
                },
                {
                  id: 'numpy',
                  label: 'PYTHON',
                  content: (
                    <p className="font-mono text-label uppercase text-ink">
                      NP.EXP(X - NP.MAX(X)) / NP.SUM(NP.EXP(X - NP.MAX(X)))
                    </p>
                  ),
                },
                {
                  id: 'quiz',
                  label: 'QUIZ',
                  content: (
                    <p className="font-serif text-prose text-ink">
                      3-question mastery check graded server-side.
                    </p>
                  ),
                },
              ]}
            />
          </div>

          {/* 7. Inputs */}
          <div className="space-y-4 border-t-3 border-border pt-6">
            <h3 className="font-heading text-h3 font-bold uppercase tracking-heading text-ink">
              07. Inputs
            </h3>
            <Input
              label="FORMULA SLUG"
              placeholder="e.g. scaled-dot-product-attention"
              hint="4px bottom border · 4px blue focus outline offset 2px"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
            />
            <Input
              label="QUIZ ANSWER"
              defaultValue="999"
              error="EXPECTED PROBABILITY SUM EQUAL TO 1.0"
              readOnly
            />
          </div>

          {/* 8. Dialog */}
          <div className="space-y-3 border-t-3 border-border pt-6">
            <h3 className="font-heading text-h3 font-bold uppercase tracking-heading text-ink">
              08. Dialog
            </h3>
            <Button variant="secondary" onClick={() => setDialogOpen(true)}>
              OPEN {theme.toUpperCase()} DIALOG
            </Button>
            <Dialog
              open={dialogOpen}
              onClose={() => setDialogOpen(false)}
              title="SIGN IN TO TRACK MASTERY"
              description="Magic-link auth syncs your SM-2 review queue and daily streak."
              footer={
                <>
                  <Button variant="secondary" size="sm" onClick={() => setDialogOpen(false)}>
                    CANCEL
                  </Button>
                  <Button variant="primary" size="sm" onClick={() => setDialogOpen(false)}>
                    CONFIRM
                  </Button>
                </>
              }
            >
              <Input
                label="ENGINEER EMAIL"
                type="email"
                placeholder="you@lab.dev"
                hint="Native <dialog> traps focus and closes on Escape."
              />
            </Dialog>
          </div>

          {/* 9. Toast (Slanted Stickers) */}
          <div className="space-y-4 border-t-3 border-border pt-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-heading text-h3 font-bold uppercase tracking-heading text-ink">
                09. Toast (Slanted Stickers)
              </h3>
              <Button
                variant="primary"
                size="sm"
                onClick={() =>
                  setLiveToast({
                    variant: 'success',
                    message: `${theme.toUpperCase()} MASTERED: SOFTMAX FUNCTION. FIRST REVIEW IN 1 DAY.`,
                  })
                }
              >
                FIRE LIVE TOAST
              </Button>
            </div>
            <div className="grid grid-cols-1 gap-5 px-2 py-2 sm:grid-cols-2">
              <Toast
                inline
                variant="info"
                title="NOT MASTERED"
                message="YOU RAN THE CODE. PASS 2 OF 3 QUESTIONS NEXT."
              />
              <Toast
                inline
                variant="success"
                title="MASTERED"
                message="PROVEN 3 OF 3. NEXT REVIEW SCHEDULED IN 6 DAYS."
              />
              <Toast
                inline
                variant="warning"
                title="NOT MASTERED"
                message="YOU READ IT. YOU DID NOT PROVE IT. TAKE THE CHECK."
              />
              <Toast
                inline
                variant="error"
                title="REVIEW OVERDUE"
                message="2 FORMULAS DUE TODAY. CLEAR THEM IN REVIEW."
              />
            </div>
          </div>

          {/* 10. Skeleton */}
          <div className="space-y-3 border-t-3 border-border pt-6">
            <h3 className="font-heading text-h3 font-bold uppercase tracking-heading text-ink">
              10. Skeleton (Hazard Stripes)
            </h3>
            <div className="space-y-3">
              <Skeleton label="Loading formula heading" className="h-8 w-3/4" />
              <Skeleton label="Loading formula block" className="h-20 w-full" />
            </div>
          </div>

          {/* 11. ProgressBlock */}
          <div className="space-y-3 border-t-3 border-border pt-6">
            <h3 className="font-heading text-h3 font-bold uppercase tracking-heading text-ink">
              11. ProgressBlock
            </h3>
            <div className="flex flex-wrap items-start gap-6">
              <ProgressBlock
                title="LLM CORE (16)"
                size="md"
                counts={{
                  total: 16,
                  mastered: 6,
                  practiced: 4,
                  read: 3,
                  overdue: 1,
                }}
              />
              <ProgressBlock
                title="RL FOUNDATIONS (9)"
                size="sm"
                cells={[
                  'mastered',
                  'mastered',
                  'mastered',
                  'practiced',
                  'practiced',
                  'read',
                  'overdue',
                  'empty',
                  'empty',
                ]}
              />
            </div>
          </div>

          {/* 12. TallyStreak, Stamps & SVG Doodles */}
          <div className="space-y-3 border-t-2 border-border pt-6">
            <h3 className="font-hand text-h3 font-bold text-ink">
              12. TallyStreak, Stamps &amp; Static Doodles
            </h3>
            <div className="flex flex-wrap items-center gap-4">
              <TallyStreak days={7} freezes={1} />
              <Stamp status="UNSEEN" />
              <Stamp status="READ" />
              <Stamp status="PRACTICED" />
              <Stamp status="MASTERED" />
              <Stamp status="OVERDUE" />
            </div>
            <div className="flex flex-wrap items-center gap-4 pt-2">
              <DoodleAttentionMatrix className="h-20 w-20" />
              <DoodleLightbulb />
              <DoodleStar />
            </div>
          </div>

          {/* 13. Section Header (Outline-stroked numerals 01–20) */}
          <div className="space-y-3 border-t-3 border-border pt-6">
            <h3 className="font-heading text-h3 font-bold uppercase tracking-heading text-ink">
              12. Section Headers (01–20)
            </h3>
            <div className="border-3 border-border">
              <SectionHeader number={1} title="ATTENTION" kicker="OUTLINE NUMERAL 01" />
              <SectionHeader
                number={20}
                title="COLOPHON"
                kicker="OUTLINE NUMERAL 20"
                className="border-b-0"
              />
            </div>
          </div>
        </div>
      </div>

      {liveToast && (
        <Toast
          variant={liveToast.variant}
          title="LIVE STICKER"
          message={liveToast.message}
          durationMs={4000}
          onDismiss={() => setLiveToast(null)}
        />
      )}
    </section>
  )
}

export function DesignShowcase() {
  const [themeFilter, setThemeFilter] = useState<ThemeFilter>('both')
  const [widthMode, setWidthMode] = useState<WidthMode>('responsive')

  const showTwoColumns = themeFilter === 'both' && widthMode === 'responsive'

  return (
    <main id="main" className="min-h-screen bg-paper px-4 py-6 text-ink sm:px-6 lg:px-10 lg:py-10">
      <div className="mx-auto max-w-7xl space-y-8">
        {/* Top Hero Banner */}
        <header className="space-y-4 border-b-2 border-border pb-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Tag variant="read">BACKPROP LAB · STYLE.MD</Tag>
            <span className="font-mono text-label uppercase text-ink">
              NOTEBOOK PAPER · WOBBLY 2PX INK · 1.25 SCALE
            </span>
          </div>

          <h1 className="font-display text-display tracking-heading text-ink">DESIGN SYSTEM</h1>

          <p className="max-w-prose font-serif text-prose text-ink">
            Hand-drawn notebook component showcase. Built mobile-first at 360px and verified for
            WCAG AA contrast across light paper, dark chalkboard, and Readable sans mode.
          </p>

          {/* Interactive Filter Controls */}
          <div className="flex flex-col gap-4 pt-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <ReadableModeToggle />
            </div>
            <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Theme view">
              <span className="font-mono text-label font-bold uppercase text-ink">THEME:</span>
              {(['both', 'light', 'dark'] as const).map((option) => (
                <Button
                  key={option}
                  size="sm"
                  variant={themeFilter === option ? 'primary' : 'secondary'}
                  aria-pressed={themeFilter === option}
                  onClick={() => setThemeFilter(option)}
                >
                  {option.toUpperCase()}
                </Button>
              ))}
            </div>

            <div
              className="flex flex-wrap items-center gap-2"
              role="group"
              aria-label="Width frame"
            >
              <span className="font-mono text-label font-bold uppercase text-ink">WIDTH:</span>
              <Button
                size="sm"
                variant={widthMode === 'responsive' ? 'primary' : 'secondary'}
                aria-pressed={widthMode === 'responsive'}
                onClick={() => setWidthMode('responsive')}
              >
                RESPONSIVE
              </Button>
              <Button
                size="sm"
                variant={widthMode === 'mobile-360' ? 'primary' : 'secondary'}
                aria-pressed={widthMode === 'mobile-360'}
                onClick={() => setWidthMode('mobile-360')}
              >
                360PX
              </Button>
              <Button
                size="sm"
                variant={widthMode === 'desktop' ? 'primary' : 'secondary'}
                aria-pressed={widthMode === 'desktop'}
                onClick={() => setWidthMode('desktop')}
              >
                DESKTOP
              </Button>
            </div>
          </div>
        </header>

        {/* Specimen Grid */}
        <div
          className={cn(
            'grid gap-8',
            showTwoColumns ? 'grid-cols-1 xl:grid-cols-2' : 'grid-cols-1'
          )}
        >
          {(themeFilter === 'both' || themeFilter === 'light') && (
            <ThemeSpecimen theme="light" widthMode={widthMode} />
          )}
          {(themeFilter === 'both' || themeFilter === 'dark') && (
            <ThemeSpecimen theme="dark" widthMode={widthMode} />
          )}
        </div>
      </div>
    </main>
  )
}
