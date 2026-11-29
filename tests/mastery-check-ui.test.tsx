import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MasteryCheck } from '@/components/learn/MasteryCheck'
import { eventTracker } from '@/lib/client/eventTracker'
import type { ClientQuizQuestion } from '@/lib/quiz-questions'

const CLIENT_QUESTIONS: readonly ClientQuizQuestion[] = [
  {
    type: 'mcq',
    prompt: 'First question?',
    options: ['Alpha', 'Beta', 'Gamma', 'Delta'],
  },
  {
    type: 'mcq',
    prompt: 'Second question?',
    options: ['One', 'Two', 'Three', 'Four'],
  },
  {
    type: 'numeric',
    prompt: 'Numeric target?',
    tolerance: 0.001,
  },
]

describe('MasteryCheck component', () => {
  beforeEach(() => {
    eventTracker.clear()
    vi.restoreAllMocks()
  })

  afterEach(() => {
    cleanup()
    eventTracker.stop()
    eventTracker.clear()
  })

  it('shows 3 questions one at a time, preserves originalIndex when shuffled, submits answers, and displays explanations', async () => {
    // Deterministic RNG guaranteeing index 0..3 gets shuffled out of natural order
    vi.spyOn(Math, 'random').mockReturnValue(0.25)

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        score: 2,
        passed: true,
        newState: 'MASTERED',
        quizBest: 2,
        masteredAt: '2026-11-29T10:00:00.000Z',
        nextReviewAt: '2026-11-30T10:00:00.000Z',
        attemptsToday: 1,
        attemptsRemaining: 9,
        results: [
          {
            questionIndex: 0,
            correct: true,
            explanation: 'Beta is option index 1.',
            correctIndex: 1,
          },
          {
            questionIndex: 1,
            correct: false,
            explanation: 'Two is option index 1.',
            correctIndex: 1,
          },
          {
            questionIndex: 2,
            correct: true,
            explanation: '7.999 is within ±0.001 of 8.',
            correctAnswer: 8,
          },
        ],
      }),
    })
    vi.stubGlobal('fetch', fetchMock)

    render(<MasteryCheck formulaId="cross-entropy" questions={CLIENT_QUESTIONS} />)

    // Step 1/3 visible alone
    expect(screen.getByTestId('quiz-progress-label').textContent).toContain('QUESTION 1 / 3')
    expect(screen.getByText('First question?')).toBeTruthy()
    expect(screen.queryByText('Second question?')).toBeNull()

    // Select 'Beta' (originalIndex = 1 regardless of shuffled button position)
    const betaButton = screen.getByRole('radio', { name: /Beta/ })
    expect(betaButton.getAttribute('data-original-index')).toBe('1')
    fireEvent.click(betaButton)
    fireEvent.click(screen.getByRole('button', { name: /NEXT QUESTION/i }))

    // Step 2/3
    expect(screen.getByTestId('quiz-progress-label').textContent).toContain('QUESTION 2 / 3')
    expect(screen.getByText('Second question?')).toBeTruthy()
    fireEvent.click(screen.getByRole('radio', { name: /One/ })) // originalIndex = 0
    fireEvent.click(screen.getByRole('button', { name: /NEXT QUESTION/i }))

    // Step 3/3 numeric question
    expect(screen.getByTestId('quiz-progress-label').textContent).toContain('QUESTION 3 / 3')
    expect(screen.getByText('Numeric target?')).toBeTruthy()
    expect(screen.queryByText('First question?')).toBeNull()
    expect(screen.getByText(/ACCEPTED WITHIN ±0.001/)).toBeTruthy()

    const numericInput = screen.getByLabelText('Numeric answer')
    fireEvent.change(numericInput, { target: { value: '7.999' } })
    fireEvent.click(screen.getByRole('button', { name: /SUBMIT ANSWERS/i }))

    await waitFor(() => {
      expect(screen.getByTestId('quiz-results')).toBeTruthy()
    })

    // Submitted original indices [1, 0] and numeric 7.999
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/quiz/submit',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({
          formulaId: 'cross-entropy',
          answers: [
            { type: 'mcq', selectedIndex: 1 },
            { type: 'mcq', selectedIndex: 0 },
            { type: 'numeric', value: 7.999 },
          ],
        }),
      })
    )

    // Score & all explanations rendered after submission
    expect(screen.getByTestId('quiz-score').textContent).toContain('2 / 3')
    expect(screen.getByText('MASTERED. FIRST REVIEW SCHEDULED IN 1 DAY.')).toBeTruthy()
    expect(screen.getByText('Beta is option index 1.')).toBeTruthy()
    expect(screen.getByText('Two is option index 1.')).toBeTruthy()
    expect(screen.getByText('7.999 is within ±0.001 of 8.')).toBeTruthy()

    // Queued quiz_start & quiz_submit telemetry events
    const events = eventTracker.getQueue()
    expect(events.map((e) => e.type)).toEqual(['quiz_start', 'quiz_submit'])
  })

  it('displays clear daily limit state when server returns 429', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 429,
      json: async () => ({
        error:
          'DAILY LIMIT HIT: MAX 10 ATTEMPTS PER FORMULA PER DAY. RE-READ THE WORKED EXAMPLE AND COME BACK TOMORROW.',
        attemptsToday: 10,
        attemptsRemaining: 0,
      }),
    })
    vi.stubGlobal('fetch', fetchMock)

    render(<MasteryCheck formulaId="cross-entropy" questions={CLIENT_QUESTIONS} />)

    fireEvent.click(screen.getByRole('radio', { name: /Alpha/ }))
    fireEvent.click(screen.getByRole('button', { name: /NEXT QUESTION/i }))
    fireEvent.click(screen.getByRole('radio', { name: /One/ }))
    fireEvent.click(screen.getByRole('button', { name: /NEXT QUESTION/i }))
    fireEvent.change(screen.getByLabelText('Numeric answer'), { target: { value: '8' } })
    fireEvent.click(screen.getByRole('button', { name: /SUBMIT ANSWERS/i }))

    await waitFor(() => {
      expect(screen.getByTestId('quiz-error')).toBeTruthy()
    })

    expect(screen.getByText('DAILY LIMIT HIT')).toBeTruthy()
    expect(
      screen.getByText(
        'DAILY LIMIT HIT: MAX 10 ATTEMPTS PER FORMULA PER DAY. RE-READ THE WORKED EXAMPLE AND COME BACK TOMORROW.'
      )
    ).toBeTruthy()
  })

  it('displays honest fail copy when score is below 2 of 3', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        score: 1,
        passed: false,
        newState: 'PRACTICED',
        nextReviewAt: null,
        attemptsToday: 1,
        attemptsRemaining: 9,
        results: [
          { questionIndex: 0, correct: true, explanation: 'Beta is option index 1.' },
          {
            questionIndex: 1,
            correct: false,
            explanation: 'Two is option index 1.',
            correctIndex: 1,
          },
          { questionIndex: 2, correct: false, explanation: 'Answer is 8.', correctAnswer: 8 },
        ],
      }),
    })
    vi.stubGlobal('fetch', fetchMock)

    render(<MasteryCheck formulaId="cross-entropy" questions={CLIENT_QUESTIONS} />)

    fireEvent.click(screen.getByRole('radio', { name: /Alpha/ }))
    fireEvent.click(screen.getByRole('button', { name: /NEXT QUESTION/i }))
    fireEvent.click(screen.getByRole('radio', { name: /One/ }))
    fireEvent.click(screen.getByRole('button', { name: /NEXT QUESTION/i }))
    fireEvent.change(screen.getByLabelText('Numeric answer'), { target: { value: '5' } })
    fireEvent.click(screen.getByRole('button', { name: /SUBMIT ANSWERS/i }))

    await waitFor(() => {
      expect(screen.getByTestId('quiz-results')).toBeTruthy()
    })

    expect(
      screen.getByText(
        'NOT MASTERED. YOU READ IT. YOU DID NOT PROVE IT. PASS AT LEAST 2 OF 3 QUESTIONS.'
      )
    ).toBeTruthy()
  })
})
