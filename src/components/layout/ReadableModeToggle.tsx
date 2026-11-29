'use client'

import { useEffect, useState } from 'react'
import { getSavedReadableMode, setReadableMode } from '@/lib/client/notebookPrefs'
import { cn } from '@/lib/utils'

export interface ReadableModeToggleProps {
  compact?: boolean
  className?: string
}

export function ReadableModeToggle({ compact = false, className }: ReadableModeToggleProps) {
  const [readable, setReadable] = useState(false)

  useEffect(() => {
    setReadable(getSavedReadableMode())
  }, [])

  function handleToggle() {
    const next = !readable
    setReadable(next)
    setReadableMode(next)
  }

  return (
    <button
      type="button"
      data-testid="readable-mode-toggle"
      aria-pressed={readable}
      onClick={handleToggle}
      className={cn(
        'focus-ring transition-interact inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center gap-2 rounded-wobbly-sm border-2 border-border px-3 py-1.5 font-hand text-label font-bold',
        readable ? 'bg-yellow text-on-yellow shadow-hard-sm' : 'bg-paper text-ink',
        className
      )}
    >
      <span>{compact ? 'READABLE' : 'READABLE MODE'}:</span>
      <span>{readable ? 'ON (SANS)' : 'OFF (HAND)'}</span>
    </button>
  )
}
