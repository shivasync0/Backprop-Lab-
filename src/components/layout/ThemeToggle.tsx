'use client'

import { useEffect, useState } from 'react'
import { getSavedTheme, setNotebookTheme, type NotebookTheme } from '@/lib/client/notebookPrefs'
import { cn } from '@/lib/utils'

export function ThemeToggle({ className }: { className?: string }) {
  const [theme, setTheme] = useState<NotebookTheme>('light')

  useEffect(() => {
    setTheme(getSavedTheme())
  }, [])

  function handleToggle() {
    const next: NotebookTheme = theme === 'dark' ? 'light' : 'dark'
    setTheme(next)
    setNotebookTheme(next)
  }

  return (
    <button
      type="button"
      data-testid="theme-toggle-button"
      onClick={handleToggle}
      aria-label={
        theme === 'dark' ? 'Switch to light paper theme' : 'Switch to dark chalkboard theme'
      }
      className={cn(
        'focus-ring inline-flex min-h-[44px] min-w-[44px] shrink-0 cursor-pointer items-center justify-center rounded-wobbly-sm border-2 border-on-band bg-band px-2.5 py-1 font-hand text-label font-bold text-on-band hover:bg-yellow hover:text-on-yellow',
        className
      )}
    >
      {theme === 'dark' ? 'PAPER' : 'CHALK'}
    </button>
  )
}
