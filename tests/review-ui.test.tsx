import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { NavReviewLink } from '@/components/layout/NavReviewLink'
import { ReviewQueue } from '@/components/review/ReviewQueue'
import type { DueReviewItem } from '@/lib/server/reviews-service'

const DUE_ITEMS: DueReviewItem[] = [
  {
    formulaId: 'scaled-dot-product-attention',
    title: 'Scaled Dot-Product Attention',
    section: 'attention-mechanisms',
    sectionNumber: 6,
    sectionTitle: 'Attention Mechanisms',
    difficulty: 2,
    reviewIntervalDays: 7,
    isDecayed: true,
    reviewCount: 2,
    masteredAt: '2026-11-01T12:00:00.000Z',
    lastReviewedAt: '2026-11-05T12:00:00.000Z',
    nextReviewAt: '2026-11-12T12:00:00.000Z',
    overdueMs: 17 * 86_400_000,
    overdueDays: 17,
    questionIndex: 0,
    question: {
      type: 'mcq',
      prompt: 'Why divide by sqrt(d_k)?',
      options: ['Keep unit variance', 'Freeze weights', 'Reduce O(T^2)', 'Symmetric QK^T'],
    },
  },
  {
    formulaId: 'cross-entropy',
    title: 'Cross-Entropy Loss',
    section: 'probability-and-entropy',
    sectionNumber: 2,
    sectionTitle: 'Probability & Entropy',
    difficulty: 1,
    reviewIntervalDays: 1,
    isDecayed: false,
    reviewCount: 0,
    masteredAt: '2026-11-27T12:00:00.000Z',
    lastReviewedAt: null,
    nextReviewAt: '2026-11-28T12:00:00.000Z',
    overdueMs: 86_400_000,
    overdueDays: 1,
    questionIndex: 2,
    question: {
      type: 'numeric',
      prompt: 'Compute -log_2(0.25).',
      tolerance: 0.001,
    },
  },
]

describe('NavReviewLink due count badge & ReviewQueue UI', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  afterEach(() => {
    cleanup()
  })

  it('renders NavReviewLink with red overdue badge when count > 0 and updates live on reviews-changed event', () => {
    render(<NavReviewLink initialCount={2} />)

    const link = screen.getByTestId('nav-review-link')
    const badge = screen.getByTestId('nav-review-badge')
    expect(link.getAttribute('href')).toBe('/review')
    expect(badge.textContent).toBe('2')
    expect(badge.className).toContain('bg-red')
    expect(badge.className).toContain('text-on-red')

    act(() => {
      window.dispatchEvent(
        new CustomEvent('backprop:reviews-changed', { detail: { remainingCount: 0 } })
      )
    })

    expect(badge.textContent).toBe('0')
    expect(badge.className).toContain('bg-band')
  })

  it('renders red-bordered due review rows, handles MCQ pass and numeric fail/decay, and renders empty state', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          formulaId: 'scaled-dot-product-attention',
          questionIndex: 0,
          passed: true,
          correct: true,
          explanation: 'Dividing by sqrt(d_k) keeps dot-product variance near 1.',
          intervalDays: 21,
          isDecayed: false,
          nextReviewAt: '2026-12-20T12:00:00.000Z',
          reviewCount: 3,
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          formulaId: 'cross-entropy',
          questionIndex: 2,
          passed: false,
          correct: false,
          explanation: '-log_2(0.25) = 2.',
          correctAnswer: 2,
          intervalDays: 1,
          isDecayed: true,
          nextReviewAt: '2026-11-30T12:00:00.000Z',
          reviewCount: 1,
        }),
      })
    vi.stubGlobal('fetch', fetchMock)

    const eventsSpy = vi.fn()
    window.addEventListener('backprop:reviews-changed', eventsSpy)

    render(<ReviewQueue initialDue={DUE_ITEMS} />)

    const rows = screen.getAllByTestId('review-queue-row')
    expect(rows).toHaveLength(2)
    expect(rows[0]!.className).toContain('border-red')
    expect(rows[1]!.className).toContain('border-red')
    expect(screen.getByText('17D OVERDUE')).toBeTruthy()
    expect(screen.getByText('DECAYED')).toBeTruthy()

    // Submit 1st row (MCQ) -> Pass -> advances to 21 days
    fireEvent.click(screen.getByRole('radio', { name: /Keep unit variance/ }))
    const submitButtons = screen.getAllByRole('button', { name: /SUBMIT REVIEW/i })
    fireEvent.click(submitButtons[0]!)

    await waitFor(() => {
      expect(screen.getByText(/PASSED ✓ · NEXT REVIEW IN 21 DAYS/i)).toBeTruthy()
    })

    // Submit 2nd row (Numeric) -> Fail -> decayed & reset to 1 day
    const numericInput = screen.getByLabelText('Numeric review answer for Cross-Entropy Loss')
    fireEvent.change(numericInput, { target: { value: '5' } })
    fireEvent.click(screen.getByRole('button', { name: /SUBMIT REVIEW/i }))

    await waitFor(() => {
      expect(screen.getByText(/DECAYED · RESET TO 1 DAY/i)).toBeTruthy()
      expect(screen.getByText('-log_2(0.25) = 2.')).toBeTruthy()
    })

    expect(eventsSpy).toHaveBeenCalledTimes(2)
    window.removeEventListener('backprop:reviews-changed', eventsSpy)

    cleanup()
    render(<ReviewQueue initialDue={[]} />)
    expect(screen.getByTestId('review-queue-empty')).toBeTruthy()
  })
})
