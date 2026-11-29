'use client'

import { useEffect, useState } from 'react'
import { CommandPalette } from '@/components/ui'

export function TopBarSearchButton() {
  const [open, setOpen] = useState(false)

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setOpen((prev) => !prev)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])

  return (
    <>
      <button
        type="button"
        data-testid="topbar-search-button"
        onClick={() => setOpen(true)}
        aria-label="Search formulas and sections"
        className="focus-ring inline-flex min-h-[44px] min-w-[44px] shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-wobbly-sm border-2 border-on-band bg-band px-2 py-1 font-hand text-label font-bold text-on-band hover:bg-yellow hover:text-on-yellow"
      >
        <span className="hidden sm:inline">SEARCH</span>
        <kbd className="font-mono text-xs opacity-90">⌘K</kbd>
      </button>

      <CommandPalette open={open} onClose={() => setOpen(false)} />
    </>
  )
}
