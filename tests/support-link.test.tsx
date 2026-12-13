import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import {
  canShowSupportThankYou,
  markSupportThankYouShown,
  parseSupportUrl,
  shouldShowDashboardSupportCard,
  SUPPORT_FIRST_VISIT_ACK_KEY,
  SUPPORT_MIN_MASTERED,
  SUPPORT_THANK_YOU_COOLDOWN_DAYS,
} from '@/lib/support'
import { eventsBatchSchema } from '@/lib/events-schema'
import { SupportLink } from '@/components/ui/SupportLink'
import { SupportThankYouCard } from '@/components/ui/SupportThankYouCard'

const trackMock = vi.fn()
const flushMock = vi.fn().mockResolvedValue(true)

vi.mock('@/lib/client/eventTracker', () => ({
  eventTracker: {
    track: trackMock,
    flush: flushMock,
  },
}))

function createMemoryStorage(): Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> {
  const map = new Map<string, string>()
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, val) => {
      map.set(key, val)
    },
    removeItem: (key) => {
      map.delete(key)
    },
  }
}

describe('lib/support', () => {
  it('accepts valid https buymeacoffee.com URLs and rejects all others', () => {
    expect(parseSupportUrl('https://buymeacoffee.com/backproplab')).toBe(
      'https://buymeacoffee.com/backproplab'
    )
    expect(parseSupportUrl('  https://www.buymeacoffee.com/backproplab/  ')).toBe(
      'https://www.buymeacoffee.com/backproplab/'
    )

    expect(parseSupportUrl(undefined)).toBeNull()
    expect(parseSupportUrl(null)).toBeNull()
    expect(parseSupportUrl('')).toBeNull()
    expect(parseSupportUrl('   ')).toBeNull()
    expect(parseSupportUrl('http://buymeacoffee.com/backproplab')).toBeNull()
    expect(parseSupportUrl('https://evil.com/buymeacoffee.com/backproplab')).toBeNull()
    expect(parseSupportUrl('https://buymeacoffee.com.evil.com/test')).toBeNull()
    expect(parseSupportUrl('javascript:alert(1)')).toBeNull()
    expect(parseSupportUrl('not-a-url')).toBeNull()
  })

  it('enforces the 5-mastered threshold for the dashboard support card', () => {
    expect(SUPPORT_MIN_MASTERED).toBe(5)
    expect(shouldShowDashboardSupportCard(0, 'https://buymeacoffee.com/backproplab')).toBe(false)
    expect(shouldShowDashboardSupportCard(4, 'https://buymeacoffee.com/backproplab')).toBe(false)
    expect(shouldShowDashboardSupportCard(5, 'https://buymeacoffee.com/backproplab')).toBe(true)
    expect(shouldShowDashboardSupportCard(12, 'https://buymeacoffee.com/backproplab')).toBe(true)
    expect(shouldShowDashboardSupportCard(10, '')).toBe(false)
    expect(shouldShowDashboardSupportCard(10, 'http://buymeacoffee.com/backproplab')).toBe(false)
  })

  it('enforces the 7-day cooldown and handles unavailable storage safely', () => {
    expect(SUPPORT_THANK_YOU_COOLDOWN_DAYS).toBe(7)
    const storage = createMemoryStorage()
    const t0 = Date.UTC(2026, 0, 1, 12, 0, 0)

    // Never on first visit before first-visit notice is acknowledged
    expect(canShowSupportThankYou(storage, t0)).toBe(false)

    storage.setItem(SUPPORT_FIRST_VISIT_ACK_KEY, '1')
    expect(canShowSupportThankYou(storage, t0)).toBe(true)
    markSupportThankYouShown(storage, t0)
    expect(canShowSupportThankYou(storage, t0 + 1000)).toBe(false)

    const sixDaysLater = t0 + 6 * 24 * 60 * 60 * 1000
    expect(canShowSupportThankYou(storage, sixDaysLater)).toBe(false)

    const sevenDaysLater = t0 + 7 * 24 * 60 * 60 * 1000
    expect(canShowSupportThankYou(storage, sevenDaysLater)).toBe(true)

    expect(canShowSupportThankYou(null, t0)).toBe(false)
    const throwingStorage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> = {
      getItem: () => {
        throw new Error('QuotaExceeded')
      },
      setItem: () => {
        throw new Error('QuotaExceeded')
      },
      removeItem: () => {
        throw new Error('QuotaExceeded')
      },
    }
    expect(canShowSupportThankYou(throwingStorage, t0)).toBe(false)
    expect(() => markSupportThankYouShown(throwingStorage, t0)).not.toThrow()
  })

  it('validates support_click event schema with allowed placements', () => {
    const valid = eventsBatchSchema.safeParse({
      events: [
        {
          client_event_id: '11111111-1111-4111-8111-111111111111',
          type: 'support_click',
          payload: { placement: 'footer' },
        },
      ],
    })
    expect(valid.success).toBe(true)

    const invalidPlacement = eventsBatchSchema.safeParse({
      events: [
        {
          client_event_id: '11111111-1111-4111-8111-111111111111',
          type: 'support_click',
          payload: { placement: 'home_hero' },
        },
      ],
    })
    expect(invalidPlacement.success).toBe(false)
  })
})

describe('SupportLink & SupportThankYouCard', () => {
  beforeEach(() => {
    trackMock.mockClear()
    flushMock.mockClear()
    window.localStorage.clear()
  })

  afterEach(() => {
    cleanup()
  })

  it('renders nothing when support URL is unset or invalid', () => {
    const { container } = render(
      <SupportLink variant="footer" placement="footer" supportUrlOverride="" />
    )
    expect(container.firstChild).toBeNull()
  })

  it('renders secure anchor and tracks support_click with beacon flush on click', async () => {
    render(
      <SupportLink
        variant="footer"
        placement="footer"
        supportUrlOverride="https://buymeacoffee.com/backproplab"
      />
    )
    const link = screen.getByTestId('support-link-footer')
    expect(link.getAttribute('href')).toBe('https://buymeacoffee.com/backproplab')
    expect(link.getAttribute('target')).toBe('_blank')
    expect(link.getAttribute('rel')).toBe('noopener noreferrer')

    link.addEventListener('click', (e) => e.preventDefault())
    fireEvent.click(link)
    await waitFor(() => {
      expect(trackMock).toHaveBeenCalledWith('support_click', null, { placement: 'footer' })
      expect(flushMock).toHaveBeenCalledWith({ useBeacon: true })
    })
  })

  it('shows SupportThankYouCard at most once per 7 days and hides on dismiss', async () => {
    window.localStorage.setItem(SUPPORT_FIRST_VISIT_ACK_KEY, '1')
    render(<SupportThankYouCard supportUrlOverride="https://buymeacoffee.com/backproplab" />)

    const card = await screen.findByTestId('support-thank-you-card')
    expect(card).toBeTruthy()

    fireEvent.click(screen.getByTestId('dismiss-support-thank-you'))
    expect(screen.queryByTestId('support-thank-you-card')).toBeNull()

    cleanup()
    render(<SupportThankYouCard supportUrlOverride="https://buymeacoffee.com/backproplab" />)
    await waitFor(() => {
      expect(screen.queryByTestId('support-thank-you-card')).toBeNull()
    })
  })
})
