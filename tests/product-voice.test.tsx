import { describe, it, expect, afterEach } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { readFileSync } from 'fs'
import { join } from 'path'
import HomePage from '@/app/page'
import { ALL_BADGES } from '@/lib/badges'
import { formatExistingAccountMessage } from '@/lib/auth-helpers'
import { buildPublicProfileShareCopy } from '@/lib/profile'
import { ReviewQueue } from '@/components/review'

afterEach(() => {
  cleanup()
})

describe('Product voice guide & application', () => {
  it('documents the Product Voice guide in STYLE.md with the canonical mastery phrase', () => {
    const styleMd = readFileSync(join(process.cwd(), 'STYLE.md'), 'utf-8')
    expect(styleMd).toContain('## 12. Product Voice')
    expect(styleMd).toContain('NOT MASTERED. YOU READ IT. YOU DID NOT PROVE IT.')
    expect(styleMd).toMatch(/zero exclamation marks/i)
  })

  it('uses short uppercase badge names and zero exclamation marks across ALL_BADGES and SQL seed', () => {
    const seedSql = readFileSync(
      join(process.cwd(), 'supabase', 'migrations', '00009_seed_badges.sql'),
      'utf-8'
    )

    for (const badge of ALL_BADGES) {
      expect(badge.name).toBe(badge.name.toUpperCase())
      expect(badge.name).not.toContain('!')
      expect(badge.description).not.toContain('!')
      expect(seedSql).toContain(`'${badge.id}', '${badge.name}'`)
    }
    expect(seedSql).not.toContain('!')
  })

  it('replaces landing page placeholders with the blunt voice headline and next actions', () => {
    const { container } = render(<HomePage />)
    const text = container.textContent ?? ''

    expect(screen.getByRole('heading', { name: 'READ THE MATH. RUN IT. PROVE IT.' })).toBeTruthy()
    expect(text).not.toMatch(/placeholder/i)
    expect(text).not.toContain('SKELETON BUILD')
    expect(text).not.toContain('!')
  })

  it('renders blunt empty state and clear next step in ReviewQueue with zero exclamation marks', () => {
    const { container } = render(<ReviewQueue initialDue={[]} />)
    const empty = screen.getByTestId('review-queue-empty')

    expect(empty.textContent).toContain('NOTHING DUE FOR REVIEW')
    expect(empty.textContent).toContain('Pass a 3-question mastery check')
    expect(container.textContent).not.toContain('!')
  })

  it('keeps share copy and account conflict messages free of exclamation marks', () => {
    const share = buildPublicProfileShareCopy({
      origin: 'https://backproplab.com',
      slug: 'ada',
      mastered: 12,
      total: 73,
      currentStreak: 4,
    })
    const conflict = formatExistingAccountMessage('google')

    expect(share.postText).not.toContain('!')
    expect(conflict).not.toContain('!')
  })
})
