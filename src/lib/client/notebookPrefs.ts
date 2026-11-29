export type NotebookTheme = 'light' | 'dark'

const THEME_KEY = 'backprop:theme'
const READABLE_KEY = 'backprop:readable-mode'

export function getSavedTheme(): NotebookTheme {
  if (typeof window === 'undefined') return 'light'
  try {
    return window.localStorage.getItem(THEME_KEY) === 'dark' ? 'dark' : 'light'
  } catch {
    return 'light'
  }
}

export function setNotebookTheme(theme: NotebookTheme): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(THEME_KEY, theme)
  } catch {
    // Ignore storage errors
  }
  document.documentElement.classList.toggle('dark', theme === 'dark')
}

export function getSavedReadableMode(): boolean {
  if (typeof window === 'undefined') return false
  try {
    return window.localStorage.getItem(READABLE_KEY) === 'true'
  } catch {
    return false
  }
}

export function setReadableMode(enabled: boolean): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(READABLE_KEY, enabled ? 'true' : 'false')
  } catch {
    // Ignore storage errors
  }
  if (enabled) {
    document.documentElement.dataset.readable = 'true'
  } else {
    delete document.documentElement.dataset.readable
  }
}
