'use client'

import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { DoodleBracket, DoodleLightbulb, DoodleNeuralNet } from '@/components/drawing'
import { useReadTracker } from '@/hooks/useReadTracker'
import { trackPageView } from '@/lib/client/eventTracker'
import { cn } from '@/lib/utils'

export interface TocBlockItem {
  id: string
  number: string
  label: string
}

export interface FormulaReaderShellProps {
  tocItems: readonly TocBlockItem[]
  formulaId?: string
  sectionId?: string
  children: ReactNode
}

/**
 * Client reading shell providing:
 * 1. Top 8px reading-progress bar below the sticky TopBar
 * 2. Desktop sticky Table of Contents of numbered cells that fill yellow as blocks are read
 * 3. Page view & active-read tracking via useReadTracker when formulaId is supplied
 */
export function FormulaReaderShell({
  tocItems,
  formulaId,
  sectionId,
  children,
}: FormulaReaderShellProps) {
  const [scrollProgress, setScrollProgress] = useState(0)
  const [readIds, setReadIds] = useState<string[]>(() => (tocItems[0] ? [tocItems[0].id] : []))
  const [activeId, setActiveId] = useState<string>(tocItems[0]?.id ?? '')
  const [mobileTocOpen, setMobileTocOpen] = useState(false)

  const sentinelIds = useMemo(() => tocItems.map((item) => item.id), [tocItems])

  useEffect(() => {
    if (!formulaId) return
    trackPageView(formulaId, sectionId ? { section: sectionId } : {})
  }, [formulaId, sectionId])

  useReadTracker({
    formulaId: formulaId ?? '',
    sentinelIds: formulaId ? sentinelIds : [],
    alreadyRead: !formulaId,
    onReadComplete: (completedId) => {
      if (typeof window !== 'undefined') {
        window.dispatchEvent(
          new CustomEvent('backprop:formula-state', {
            detail: { formulaId: completedId, state: 'READ' },
          })
        )
      }
    },
  })

  useEffect(() => {
    function updateScrollProgress() {
      const doc = document.documentElement
      const maxScroll = doc.scrollHeight - window.innerHeight
      if (maxScroll <= 0) {
        setScrollProgress(100)
        return
      }
      const ratio = Math.min(1, Math.max(0, window.scrollY / maxScroll))
      setScrollProgress(Math.round(ratio * 100))
    }

    updateScrollProgress()
    window.addEventListener('scroll', updateScrollProgress, { passive: true })
    window.addEventListener('resize', updateScrollProgress, { passive: true })
    return () => {
      window.removeEventListener('scroll', updateScrollProgress)
      window.removeEventListener('resize', updateScrollProgress)
    }
  }, [])

  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return

    const observer = new IntersectionObserver(
      (entries) => {
        const visible: string[] = []
        for (const entry of entries) {
          if (entry.isIntersecting && entry.target.id) {
            visible.push(entry.target.id)
          }
        }
        if (visible.length === 0) return

        setActiveId(visible[0] ?? '')
        setReadIds((prev) => {
          const merged = new Set(prev)
          for (const id of visible) {
            merged.add(id)
          }
          return merged.size === prev.length ? prev : Array.from(merged)
        })
      },
      {
        rootMargin: '-15% 0px -35% 0px',
        threshold: 0.1,
      }
    )

    for (const item of tocItems) {
      const el = document.getElementById(item.id)
      if (el) observer.observe(el)
    }

    return () => observer.disconnect()
  }, [tocItems])

  return (
    <>
      {/* Thick 8px reading-progress bar */}
      <div className="sticky top-14 z-30 w-full border-b-3 border-border bg-paper">
        <div
          role="progressbar"
          aria-label="Reading progress"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={scrollProgress}
          data-testid="reading-progress-bar"
          className="h-[8px] w-full bg-paper"
        >
          <div
            data-testid="reading-progress-fill"
            style={{ width: `${scrollProgress}%` }}
            className="h-full bg-yellow transition-[width] duration-75 motion-reduce:transition-none"
          />
        </div>
      </div>

      <div className="mx-auto max-w-7xl border-x-0 border-border bg-paper/95 xl:border-x-2">
        {/* Mobile collapsible contents drawer */}
        <div className="border-b-2 border-border p-3 lg:hidden">
          <button
            type="button"
            data-testid="mobile-toc-toggle"
            aria-expanded={mobileTocOpen}
            onClick={() => setMobileTocOpen((prev) => !prev)}
            className="focus-ring flex min-h-[44px] w-full cursor-pointer items-center justify-between rounded-wobbly-sm border-2 border-border bg-paper px-3 py-2 font-hand text-label font-bold text-ink"
          >
            <span>
              NOTEBOOK CONTENTS ({readIds.length}/{tocItems.length} READ)
            </span>
            <span>{mobileTocOpen ? 'HIDE ▲' : 'OPEN ▼'}</span>
          </button>

          {mobileTocOpen && (
            <nav aria-label="Mobile formula table of contents" className="mt-3">
              <ol className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {tocItems.map((item) => {
                  const isRead = readIds.includes(item.id)
                  return (
                    <li key={item.id}>
                      <a
                        href={`#${item.id}`}
                        onClick={() => setMobileTocOpen(false)}
                        className="focus-ring flex min-h-[44px] items-center gap-2 rounded-wobbly-sm border-2 border-border bg-paper px-3 py-2 font-hand text-label font-bold text-ink"
                      >
                        <span
                          className={cn(
                            'rounded-wobbly-sm border border-border px-1.5 py-0.5 font-mono text-xs',
                            isRead ? 'bg-yellow text-on-yellow' : 'bg-paper text-ink'
                          )}
                        >
                          {item.number}
                        </span>
                        <span>{item.label}</span>
                      </a>
                    </li>
                  )
                })}
              </ol>
            </nav>
          )}
        </div>

        <div className="grid grid-cols-12">
          {/* Desktop Left Sticky Table of Contents */}
          <aside
            aria-label="Formula table of contents"
            data-testid="sticky-toc"
            className="hidden lg:col-span-3 lg:block lg:border-r-2 lg:border-border"
          >
            <div className="sticky top-20 p-5">
              <div className="border-b-2 border-border pb-3">
                <p className="font-hand text-label font-bold text-ink">CONTENTS</p>
                <p className="mt-1 font-mono text-xs text-pencil">
                  {readIds.length}/{tocItems.length} READ
                </p>
              </div>

              <nav className="mt-4">
                <ol className="space-y-2">
                  {tocItems.map((item) => {
                    const isRead = readIds.includes(item.id)
                    const isActive = activeId === item.id

                    return (
                      <li key={item.id}>
                        <a
                          href={`#${item.id}`}
                          data-toc-cell={item.id}
                          data-read={isRead ? 'true' : 'false'}
                          onClick={() => {
                            setActiveId(item.id)
                            setReadIds((prev) =>
                              prev.includes(item.id) ? prev : [...prev, item.id]
                            )
                          }}
                          className={cn(
                            'focus-ring transition-interact flex min-h-[44px] items-stretch rounded-wobbly-sm border-2 border-border bg-paper text-ink hover:rotate-[0.5deg]',
                            isActive && 'shadow-hard-sm'
                          )}
                        >
                          <span
                            data-toc-number={item.number}
                            className={cn(
                              'flex w-10 shrink-0 items-center justify-center border-r-2 border-border font-mono text-xs font-bold',
                              isRead ? 'bg-yellow text-on-yellow' : 'bg-paper text-ink'
                            )}
                          >
                            {item.number}
                          </span>
                          <span className="flex min-w-0 flex-1 items-center px-2.5 py-2 font-hand text-label font-bold text-ink">
                            <span className="truncate">{item.label}</span>
                          </span>
                        </a>
                      </li>
                    )
                  })}
                </ol>
              </nav>
            </div>
          </aside>

          {/* Center Primary Reading Column */}
          <div className="col-span-12 space-y-8 p-4 sm:p-6 lg:col-span-6 lg:border-r-2 lg:border-border lg:p-8">
            {children}
          </div>

          {/* Desktop Right Margin-Notes Column */}
          <aside
            aria-label="Study margin notes"
            data-testid="margin-notes-column"
            className="hidden lg:col-span-3 lg:block"
          >
            <div className="sticky top-20 space-y-6 p-5">
              <div className="rounded-wobbly border-2 border-border bg-paper p-4 shadow-hard-sm">
                <div className="flex items-center gap-2">
                  <DoodleLightbulb className="h-6 w-6 shrink-0" />
                  <p className="font-hand text-label font-bold text-ink">MARGIN NOTE</p>
                </div>
                <p className="mt-2 font-hand text-base text-pencil">
                  Read the equation first, check the dimensions on paper, then run the NumPy box
                  before opening the quiz.
                </p>
              </div>

              <div className="flex items-start gap-2 rounded-wobbly border-2 border-border bg-yellow p-4 text-on-yellow shadow-hard-sm">
                <DoodleBracket className="h-14 w-4 shrink-0" />
                <div className="space-y-1">
                  <p className="font-hand text-label font-bold">HONEST PROGRESS</p>
                  <p className="font-hand text-sm">
                    70% reading marks READ. Running NumPy marks PRACTICED. Passing 2/3 marks
                    MASTERED.
                  </p>
                </div>
              </div>

              <div className="flex flex-col items-center gap-2 rounded-wobbly border-2 border-border bg-paper p-4 text-center">
                <DoodleNeuralNet />
                <p className="font-hand text-xs text-pencil">
                  Active block: {tocItems.find((t) => t.id === activeId)?.label ?? 'Title'}
                </p>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </>
  )
}
