'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { FORMULAS_INDEX, SECTIONS_INDEX } from '@/lib/generated'
import { cn } from '@/lib/utils'

export interface CommandPaletteProps {
  open: boolean
  onClose: () => void
}

interface SearchResult {
  id: string
  kind: 'formula' | 'section'
  title: string
  subtitle: string
  href: string
}

/**
 * Cmd/Ctrl+K notebook search palette across all formulas and 20 curriculum sections.
 */
export function CommandPalette({ open, onClose }: CommandPaletteProps) {
  const [query, setQuery] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (open) {
      setQuery('')
      setActiveIndex(0)
      const t = window.setTimeout(() => inputRef.current?.focus(), 20)
      return () => window.clearTimeout(t)
    }
    return undefined
  }, [open])

  const results = useMemo<SearchResult[]>(() => {
    const q = query.trim().toLowerCase()
    const formulaItems: SearchResult[] = FORMULAS_INDEX.map((f) => ({
      id: `formula:${f.id}`,
      kind: 'formula',
      title: f.title,
      subtitle: `${f.section} · difficulty ${f.difficulty}/3`,
      href: `/learn/${f.section}/${f.id}`,
    }))
    const sectionItems: SearchResult[] = SECTIONS_INDEX.map((s) => ({
      id: `section:${s.id}`,
      kind: 'section',
      title: `${s.paddedNumber} ${s.title}`,
      subtitle: `${s.track.toUpperCase()} · ${s.formulaCount} formula(s)`,
      href: `/learn/${s.id}`,
    }))

    const all = [...formulaItems, ...sectionItems]
    if (!q) return all.slice(0, 10)
    return all
      .filter(
        (item) =>
          item.title.toLowerCase().includes(q) || item.subtitle.toLowerCase().includes(q)
      )
      .slice(0, 12)
  }, [query])

  useEffect(() => {
    setActiveIndex(0)
  }, [query])

  if (!open) return null

  function navigateTo(href: string) {
    onClose()
    window.location.assign(href)
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Escape') {
      e.preventDefault()
      onClose()
    } else if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActiveIndex((prev) => (results.length > 0 ? (prev + 1) % results.length : 0))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActiveIndex((prev) =>
        results.length > 0 ? (prev - 1 + results.length) % results.length : 0
      )
    } else if (e.key === 'Enter' && results[activeIndex]) {
      e.preventDefault()
      navigateTo(results[activeIndex].href)
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Search formulas and sections"
      data-testid="command-palette"
      className="fixed inset-0 z-50 flex items-start justify-center bg-band/60 px-4 pt-16 sm:pt-24"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
      onKeyDown={handleKeyDown}
    >
      <div className="w-full max-w-xl rounded-wobbly border-2 border-border bg-paper text-ink shadow-hard">
        <div className="flex items-center gap-2 border-b-2 border-border p-3">
          <label htmlFor="command-palette-input" className="sr-only">
            Search formulas and sections
          </label>
          <input
            ref={inputRef}
            id="command-palette-input"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search Softmax, Attention, Bellman..."
            className="focus-ring min-h-[44px] flex-1 rounded-wobbly-sm border-2 border-border bg-paper px-3 py-2 font-mono text-base text-ink placeholder:text-pencil"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search"
            className="focus-ring inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-wobbly-sm border-2 border-border bg-paper px-3 py-2 font-hand text-label font-bold text-ink"
          >
            ESC
          </button>
        </div>

        <ul
          role="listbox"
          aria-label="Search results"
          className="max-h-80 divide-y-2 divide-border overflow-y-auto p-2"
        >
          {results.length === 0 ? (
            <li className="p-4 font-hand text-label font-bold text-pencil">
              NO MATCHING FORMULA OR SECTION.
            </li>
          ) : (
            results.map((item, idx) => (
              <li key={item.id} role="option" aria-selected={idx === activeIndex}>
                <Link
                  href={item.href}
                  onClick={onClose}
                  className={cn(
                    'focus-ring flex min-h-[44px] w-full cursor-pointer items-center justify-between gap-3 rounded-wobbly-sm px-3 py-2.5 text-left',
                    idx === activeIndex
                      ? 'bg-yellow text-on-yellow'
                      : 'bg-paper text-ink hover:underline'
                  )}
                >
                  <div>
                    <p className="font-hand text-base font-bold">{item.title}</p>
                    <p className="font-mono text-xs opacity-80">{item.subtitle}</p>
                  </div>
                  <span className="font-mono text-xs font-bold uppercase">{item.kind}</span>
                </Link>
              </li>
            ))
          )}
        </ul>
      </div>
    </div>
  )
}
