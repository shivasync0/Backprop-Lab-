'use client'

import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { cn } from '@/lib/utils'

export interface TabItem {
  id: string
  label: string
  content: ReactNode
  disabled?: boolean
}

export interface TabsProps {
  items: TabItem[]
  defaultTab?: string
  value?: string
  onChange?: (tabId: string) => void
  ariaLabel?: string
  className?: string
}

/**
 * Chunky folder tabs matching the WAI-ARIA Tabs pattern.
 * Active tab overlaps the panel's top 3px border to create a physical folder silhouette.
 */
export function Tabs({
  items,
  defaultTab,
  value,
  onChange,
  ariaLabel = 'Sections',
  className,
}: TabsProps) {
  const baseId = useId()
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([])

  const firstEnabled = items.find((item) => !item.disabled)?.id ?? items[0]?.id ?? ''
  const [internalTab, setInternalTab] = useState<string>(defaultTab ?? firstEnabled)

  const activeId = value ?? internalTab
  const activeItem = items.find((item) => item.id === activeId) ?? items[0]

  function selectTab(nextId: string) {
    if (value === undefined) {
      setInternalTab(nextId)
    }
    onChange?.(nextId)
  }

  function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>, currentIndex: number) {
    const enabledIndices = items
      .map((item, idx) => (item.disabled ? -1 : idx))
      .filter((idx) => idx !== -1)

    if (enabledIndices.length === 0) return

    const pos = enabledIndices.indexOf(currentIndex)
    let nextIndex: number | undefined

    switch (event.key) {
      case 'ArrowRight':
        nextIndex = enabledIndices[(pos + 1) % enabledIndices.length]
        break
      case 'ArrowLeft':
        nextIndex = enabledIndices[(pos - 1 + enabledIndices.length) % enabledIndices.length]
        break
      case 'Home':
        nextIndex = enabledIndices[0]
        break
      case 'End':
        nextIndex = enabledIndices[enabledIndices.length - 1]
        break
      default:
        return
    }

    if (nextIndex !== undefined) {
      event.preventDefault()
      const nextItem = items[nextIndex]
      if (nextItem) {
        selectTab(nextItem.id)
        tabRefs.current[nextIndex]?.focus()
      }
    }
  }

  return (
    <div className={cn('w-full', className)}>
      <div role="tablist" aria-label={ariaLabel} className="flex flex-wrap items-end gap-1.5">
        {items.map((item, idx) => {
          const isActive = item.id === activeItem?.id
          const tabId = `${baseId}-tab-${item.id}`
          const panelId = `${baseId}-panel-${item.id}`

          return (
            <button
              key={item.id}
              ref={(el) => {
                tabRefs.current[idx] = el
              }}
              id={tabId}
              role="tab"
              type="button"
              disabled={item.disabled}
              aria-selected={isActive}
              aria-controls={panelId}
              tabIndex={isActive ? 0 : -1}
              onClick={() => !item.disabled && selectTab(item.id)}
              onKeyDown={(e) => handleKeyDown(e, idx)}
              className={cn(
                'focus-ring min-h-[44px] min-w-[44px] rounded-none border-3 border-border font-heading text-xs font-bold uppercase tracking-heading sm:text-sm',
                isActive
                  ? 'relative z-10 -mb-[3px] border-b-0 bg-paper px-3 pb-[calc(0.5rem+3px)] pt-2.5 text-ink sm:px-4'
                  : 'transition-interact bg-ink px-3 py-2 text-paper hover:-translate-y-[2px] sm:px-4',
                item.disabled && 'cursor-not-allowed opacity-50 hover:translate-y-0'
              )}
            >
              {item.label}
            </button>
          )
        })}
      </div>

      {activeItem && (
        <div
          id={`${baseId}-panel-${activeItem.id}`}
          role="tabpanel"
          aria-labelledby={`${baseId}-tab-${activeItem.id}`}
          tabIndex={0}
          className="focus-ring relative z-0 rounded-none border-3 border-border bg-paper p-4 text-ink shadow-hard sm:p-6"
        >
          {activeItem.content}
        </div>
      )}
    </div>
  )
}
