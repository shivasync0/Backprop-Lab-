'use client'

import { useId, useState, type KeyboardEvent, type ReactNode } from 'react'
import { cn } from '@/lib/utils'

export interface TabItem {
  id: string
  label: string
  content: ReactNode
  disabled?: boolean
}

export interface TabsProps {
  items: TabItem[]
  defaultTabId?: string
  activeTabId?: string
  onTabChange?: (tabId: string) => void
  ariaLabel?: string
  className?: string
}

/**
 * Notebook index tabs with overlapping active tab, wobbly 2px borders,
 * 44px minimum tap targets, and ArrowLeft / ArrowRight / Home / End navigation.
 */
export function Tabs({
  items,
  defaultTabId,
  activeTabId,
  onTabChange,
  ariaLabel = 'Notebook section tabs',
  className,
}: TabsProps) {
  const baseId = useId()
  const firstEnabled = items.find((item) => !item.disabled)?.id ?? items[0]?.id ?? ''
  const [internalId, setInternalId] = useState(defaultTabId ?? firstEnabled)

  const currentId = activeTabId ?? internalId
  const activeItem = items.find((item) => item.id === currentId) ?? items[0]

  function selectTab(nextId: string) {
    if (activeTabId === undefined) {
      setInternalId(nextId)
    }
    onTabChange?.(nextId)
  }

  function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const enabledIndexes = items
      .map((item, idx) => (item.disabled ? -1 : idx))
      .filter((idx) => idx !== -1)

    if (enabledIndexes.length === 0) return

    const pos = enabledIndexes.indexOf(index)
    let nextIdx: number | undefined

    if (event.key === 'ArrowRight') {
      nextIdx = enabledIndexes[(pos + 1) % enabledIndexes.length]
    } else if (event.key === 'ArrowLeft') {
      nextIdx = enabledIndexes[(pos - 1 + enabledIndexes.length) % enabledIndexes.length]
    } else if (event.key === 'Home') {
      nextIdx = enabledIndexes[0]
    } else if (event.key === 'End') {
      nextIdx = enabledIndexes[enabledIndexes.length - 1]
    }

    if (nextIdx !== undefined) {
      event.preventDefault()
      const targetItem = items[nextIdx]
      if (targetItem) {
        selectTab(targetItem.id)
        const nextBtn = document.getElementById(`${baseId}-tab-${targetItem.id}`)
        nextBtn?.focus()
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
              id={tabId}
              type="button"
              role="tab"
              disabled={item.disabled}
              aria-selected={isActive}
              aria-controls={panelId}
              tabIndex={isActive ? 0 : -1}
              onClick={() => !item.disabled && selectTab(item.id)}
              onKeyDown={(e) => handleKeyDown(e, idx)}
              className={cn(
                'focus-ring min-h-[44px] min-w-[44px] rounded-wobbly-sm border-2 border-border font-hand text-base font-bold sm:text-lg',
                isActive
                  ? 'relative z-10 -mb-[2px] border-b-0 bg-paper px-4 pb-[calc(0.5rem+2px)] pt-2 text-ink'
                  : 'transition-interact bg-ink px-4 py-2 text-paper hover:-translate-y-[2px]',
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
          className="focus-ring relative z-0 rounded-wobbly border-2 border-border bg-paper p-4 text-ink shadow-hard sm:p-6"
        >
          {activeItem.content}
        </div>
      )}
    </div>
  )
}
