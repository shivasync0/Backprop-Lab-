'use client'

import { useEffect, useMemo, useState, type ReactNode } from 'react'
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

      <div className="mx-auto max-w-7xl border-x-0 border-border bg-paper xl:border-x-3">
        <div className="grid grid-cols-12">
          {/* Primary reading slabs */}
          <div className="col-span-12 space-y-8 p-4 sm:p-6 lg:col-span-9 lg:border-r-3 lg:border-border lg:p-8">
            {children}
          </div>

          {/* Desktop sticky TOC of numbered cells */}
          <aside
            aria-label="Formula table of contents"
            data-testid="sticky-toc"
            className="hidden lg:col-span-3 lg:block"
          >
            <div className="sticky top-20 p-6">
              <div className="border-b-3 border-border pb-3">
                <p className="font-mono text-label font-bold uppercase text-ink">CONTENTS</p>
                <p className="mt-1 font-mono text-label uppercase text-ink">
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
                            'focus-ring transition-interact flex items-stretch border-3 border-border bg-paper text-ink hover:translate-x-[2px] hover:translate-y-[2px]',
                            isActive && 'shadow-hard-sm'
                          )}
                        >
                          <span
                            data-toc-number={item.number}
                            className={cn(
                              'flex w-10 shrink-0 items-center justify-center border-r-3 border-border font-mono text-label font-bold',
                              isRead ? 'bg-yellow text-on-yellow' : 'bg-paper text-ink'
                            )}
                          >
                            {item.number}
                          </span>
                          <span className="flex min-w-0 flex-1 items-center px-2.5 py-2 font-mono text-label font-bold uppercase text-ink">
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
        </div>
      </div>
    </>
  )
}
