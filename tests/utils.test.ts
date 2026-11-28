import { describe, it, expect } from 'vitest'
import { formatDate, todayUTC, cn } from '@/lib/utils'

describe('formatDate', () => {
  it('returns YYYY-MM-DD from a UTC date', () => {
    const date = new Date('2024-06-15T12:00:00Z')
    expect(formatDate(date)).toBe('2024-06-15')
  })

  it('handles midnight UTC correctly', () => {
    const date = new Date('2024-01-01T00:00:00Z')
    expect(formatDate(date)).toBe('2024-01-01')
  })
})

describe('todayUTC', () => {
  it('returns a string matching YYYY-MM-DD', () => {
    expect(todayUTC()).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  })
})

describe('cn', () => {
  it('joins truthy classes', () => {
    expect(cn('a', 'b', 'c')).toBe('a b c')
  })

  it('filters out falsy values', () => {
    expect(cn('a', false, null, undefined, 'b')).toBe('a b')
  })

  it('returns empty string when all values are falsy', () => {
    expect(cn(false, null, undefined)).toBe('')
  })
})
