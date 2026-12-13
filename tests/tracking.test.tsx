import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { act, cleanup, render } from '@testing-library/react'
import { useEffect } from 'react'
import { createEventTracker } from '@/lib/client/eventTracker'
import { useReadTracker, type ReadTrackerState } from '@/hooks/useReadTracker'
import { eventsBatchSchema, TRACKABLE_EVENT_TYPES } from '@/lib/events-schema'
import { processEventsBatch } from '@/lib/server/events-service'

vi.mock('server-only', () => ({}))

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

class MockIntersectionObserver {
  static instances: MockIntersectionObserver[] = []
  callback: IntersectionObserverCallback
  observed = new Set<Element>()

  constructor(callback: IntersectionObserverCallback) {
    this.callback = callback
    MockIntersectionObserver.instances.push(this)
  }

  observe = (el: Element) => {
    this.observed.add(el)
  }

  unobserve = (el: Element) => {
    this.observed.delete(el)
  }

  disconnect = () => {
    this.observed.clear()
  }

  triggerVisible(ids: string[]) {
    const entries = ids
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => Boolean(el))
      .map(
        (target) =>
          ({
            isIntersecting: true,
            target,
          }) as unknown as IntersectionObserverEntry
      )

    if (entries.length > 0) {
      this.callback(entries, this as unknown as IntersectionObserver)
    }
  }
}

function ReadTrackerHarness(props: {
  formulaId: string
  sentinelIds: string[]
  onReadComplete?: (id: string) => void
  onState?: (state: ReadTrackerState) => void
  tracker: ReturnType<typeof createEventTracker>
}) {
  const state = useReadTracker({
    formulaId: props.formulaId,
    sentinelIds: props.sentinelIds,
    tracker: props.tracker,
    onReadComplete: props.onReadComplete,
  })

  useEffect(() => {
    props.onState?.(state)
  }, [state, props])

  return (
    <div>
      {props.sentinelIds.map((id) => (
        <section key={id} id={id} />
      ))}
    </div>
  )
}

beforeEach(() => {
  vi.useFakeTimers()
  MockIntersectionObserver.instances = []
  vi.stubGlobal('IntersectionObserver', MockIntersectionObserver)
  Object.defineProperty(document, 'visibilityState', {
    configurable: true,
    get: () => 'visible',
  })
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('Client EventTracker queue, batching, sendBeacon fallback, and backoff', () => {
  it('persists events in memory & localStorage with UUIDs and flushes every 5 seconds', async () => {
    const storage = createMemoryStorage()
    const fetchMock = vi.fn(
      async () => new Response(JSON.stringify({ accepted: 2 }), { status: 200 })
    )

    const tracker = createEventTracker({
      storage,
      storageKey: 'test_q',
      fetchFn: fetchMock as unknown as typeof fetch,
      sendBeaconFn: () => false,
    })

    const e1 = tracker.track('page_view', 'cross-entropy', { section: 'probability-and-entropy' })
    const e2 = tracker.track('snippet_run', 'cross-entropy', { ok: true })

    expect(e1.client_event_id).toMatch(/^[0-9a-f-]{36}$/i)
    expect(e2.client_event_id).not.toBe(e1.client_event_id)
    expect(tracker.getQueue()).toHaveLength(2)
    expect(storage.getItem('test_q')).toContain('cross-entropy')

    // Before 5s: not flushed yet
    await vi.advanceTimersByTimeAsync(4_900)
    expect(fetchMock).not.toHaveBeenCalled()

    // At 5s: batched and flushed
    await vi.advanceTimersByTimeAsync(200)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(tracker.getQueue()).toHaveLength(0)
    expect(storage.getItem('test_q')).toBeNull()

    tracker.stop()
  })

  it('uses navigator.sendBeacon on visibilitychange/pagehide and falls back to fetch when sendBeacon returns false', async () => {
    const storage = createMemoryStorage()
    const sendBeaconMock = vi.fn(() => true)
    const fetchMock = vi.fn(async () => new Response('{}', { status: 200 }))

    const tracker = createEventTracker({
      storage,
      storageKey: 'test_beacon',
      fetchFn: fetchMock as unknown as typeof fetch,
      sendBeaconFn: sendBeaconMock,
    })

    tracker.track('quiz_start', 'cross-entropy')
    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      get: () => 'hidden',
    })
    document.dispatchEvent(new Event('visibilitychange'))

    expect(sendBeaconMock).toHaveBeenCalledTimes(1)
    expect(fetchMock).not.toHaveBeenCalled()
    expect(tracker.getQueue()).toHaveLength(0)

    // Now test fetch fallback when sendBeacon returns false on pagehide
    sendBeaconMock.mockReturnValue(false)
    tracker.track('quiz_submit', 'cross-entropy', { score: 3 })
    window.dispatchEvent(new Event('pagehide'))

    await vi.advanceTimersByTimeAsync(10)
    expect(sendBeaconMock).toHaveBeenCalledTimes(2)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(tracker.getQueue()).toHaveLength(0)

    tracker.stop()
  })

  it('retries failed flushes with exponential backoff without losing queued events', async () => {
    const storage = createMemoryStorage()
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response('Server Error', { status: 500 }))
      .mockResolvedValueOnce(new Response('Server Error', { status: 500 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ accepted: 1 }), { status: 200 }))

    const tracker = createEventTracker({
      storage,
      storageKey: 'test_retry',
      baseBackoffMs: 1_000,
      fetchFn: fetchMock as unknown as typeof fetch,
    })

    tracker.track('snippet_edit', 'cross-entropy')

    // Initial 5s batch fails -> retry #1 scheduled at 1000ms
    await vi.advanceTimersByTimeAsync(5_000)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(tracker.getQueue()).toHaveLength(1)

    // At +1000ms: retry #1 fails -> retry #2 scheduled at 2000ms
    await vi.advanceTimersByTimeAsync(1_000)
    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(tracker.getQueue()).toHaveLength(1)

    // At +1500ms: not yet retried
    await vi.advanceTimersByTimeAsync(1_500)
    expect(fetchMock).toHaveBeenCalledTimes(2)

    // At +2000ms: retry #2 succeeds and clears queue + storage
    await vi.advanceTimersByTimeAsync(500)
    expect(fetchMock).toHaveBeenCalledTimes(3)
    expect(tracker.getQueue()).toHaveLength(0)
    expect(storage.getItem('test_retry')).toBeNull()

    tracker.stop()
  })
})

describe('useReadTracker active-time & 70% scroll rules (fake timers)', () => {
  const sentinels = ['s1', 's2', 's3', 's4', 's5', 's6', 's7', 's8', 's9', 's10']

  it('requires BOTH >= 70% scroll coverage AND >= 20s active time', async () => {
    const storage = createMemoryStorage()
    const tracker = createEventTracker({ storage, storageKey: 'rt1' })
    const onReadComplete = vi.fn()
    let latestState: ReadTrackerState | null = null

    render(
      <ReadTrackerHarness
        formulaId="cross-entropy"
        sentinelIds={sentinels}
        tracker={tracker}
        onReadComplete={onReadComplete}
        onState={(s) => {
          latestState = s
        }}
      />
    )

    const observer = MockIntersectionObserver.instances[0]!

    // 1. User interacts and scrolls 7/10 sentinels (70%), wait 19s -> NOT completed yet
    act(() => {
      window.dispatchEvent(new Event('pointerdown'))
      observer.triggerVisible(['s1', 's2', 's3', 's4', 's5', 's6', 's7'])
    })

    await act(async () => {
      await vi.advanceTimersByTimeAsync(19_000)
    })

    expect(latestState!.activeMs).toBe(19_000)
    expect(latestState!.scrollRatio).toBe(0.7)
    expect(onReadComplete).not.toHaveBeenCalled()

    // 2. Advance 1 more active second -> 20s reached -> read_complete fires!
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1_000)
    })

    expect(latestState!.activeMs).toBe(20_000)
    expect(latestState!.hasCompleted).toBe(true)
    expect(onReadComplete).toHaveBeenCalledTimes(1)
    expect(tracker.getQueue().some((e) => e.type === 'read_complete')).toBe(true)

    tracker.stop()
  })

  it('does NOT mark read when >= 20s active time passes at < 70% scroll', async () => {
    const storage = createMemoryStorage()
    const tracker = createEventTracker({ storage, storageKey: 'rt2' })
    const onReadComplete = vi.fn()
    let latestState: ReadTrackerState | null = null

    render(
      <ReadTrackerHarness
        formulaId="cross-entropy"
        sentinelIds={sentinels}
        tracker={tracker}
        onReadComplete={onReadComplete}
        onState={(s) => {
          latestState = s
        }}
      />
    )

    const observer = MockIntersectionObserver.instances[0]!

    // Only 6/10 sentinels (60%) visible, 25s active time
    act(() => {
      window.dispatchEvent(new Event('keydown'))
      observer.triggerVisible(['s1', 's2', 's3', 's4', 's5', 's6'])
    })

    await act(async () => {
      await vi.advanceTimersByTimeAsync(25_000)
    })

    expect(latestState!.activeMs).toBe(25_000)
    expect(latestState!.scrollRatio).toBe(0.6)
    expect(onReadComplete).not.toHaveBeenCalled()

    // Scrolling the 7th sentinel into view triggers completion immediately!
    act(() => {
      observer.triggerVisible(['s7'])
    })

    expect(onReadComplete).toHaveBeenCalledTimes(1)
    tracker.stop()
  })

  it('pauses active time when tab is hidden OR when there is no input for > 30 seconds', async () => {
    const storage = createMemoryStorage()
    const tracker = createEventTracker({ storage, storageKey: 'rt3' })
    const onReadComplete = vi.fn()
    let latestState: ReadTrackerState | null = null

    render(
      <ReadTrackerHarness
        formulaId="cross-entropy"
        sentinelIds={sentinels}
        tracker={tracker}
        onReadComplete={onReadComplete}
        onState={(s) => {
          latestState = s
        }}
      />
    )

    const observer = MockIntersectionObserver.instances[0]!

    // Scroll 80% into view and start reading at t = 0
    act(() => {
      window.dispatchEvent(new Event('scroll'))
      observer.triggerVisible(['s1', 's2', 's3', 's4', 's5', 's6', 's7', 's8'])
    })

    // Read actively for 10s -> activeMs = 10_000
    await act(async () => {
      await vi.advanceTimersByTimeAsync(10_000)
    })
    expect(latestState!.activeMs).toBe(10_000)

    // Hide tab for 25s -> activeMs MUST NOT increase while hidden
    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      get: () => 'hidden',
    })
    await act(async () => {
      await vi.advanceTimersByTimeAsync(25_000)
    })
    expect(latestState!.activeMs).toBe(10_000)

    // Return tab to visible at t = 35s WITHOUT new input: last input was 35s ago (> 30s idle) -> still paused!
    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      get: () => 'visible',
    })
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5_000)
    })
    expect(latestState!.activeMs).toBe(10_000)
    expect(onReadComplete).not.toHaveBeenCalled()

    // New input resumes counting -> 10s later hits 20s and completes
    act(() => {
      window.dispatchEvent(new Event('mousemove'))
    })
    await act(async () => {
      await vi.advanceTimersByTimeAsync(10_000)
    })

    expect(latestState!.activeMs).toBe(20_000)
    expect(onReadComplete).toHaveBeenCalledTimes(1)
    tracker.stop()
  })
})

describe('POST /api/events schema & progress promotion', () => {
  it('validates event allowlist and max 50 batch limit', () => {
    expect(TRACKABLE_EVENT_TYPES).toEqual([
      'page_view',
      'read_complete',
      'snippet_run',
      'snippet_edit',
      'quiz_start',
      'quiz_submit',
      'support_click',
    ])

    const tooMany = Array.from({ length: 51 }, () => ({
      client_event_id: '11111111-1111-4111-8111-111111111111',
      type: 'page_view',
    }))
    expect(eventsBatchSchema.safeParse({ events: tooMany }).success).toBe(false)

    const badType = {
      events: [
        {
          client_event_id: '11111111-1111-4111-8111-111111111111',
          type: 'force_mastered',
        },
      ],
    }
    expect(eventsBatchSchema.safeParse(badType).success).toBe(false)
  })

  it('requires authentication and upserts progress to read only when current status is unseen', async () => {
    const unauth = await processEventsBatch(
      {
        events: [
          {
            client_event_id: '11111111-1111-4111-8111-111111111111',
            type: 'page_view',
            formula_id: 'cross-entropy',
          },
        ],
      },
      {
        getAuthenticatedUser: async () => null,
        getAdminClient: () => {
          throw new Error('should not query DB unauthenticated')
        },
      }
    )
    expect(unauth.status).toBe(401)

    const eqCalls: Array<[string, string]> = []
    const eventsUpsert = vi.fn(async () => ({ error: null }))
    const progressUpsert = vi.fn(() => ({
      select: vi.fn(async () => ({ data: [{ formula_id: 'cross-entropy' }], error: null })),
    }))
    const progressUpdate = vi.fn(() => {
      const chain = {
        eq: (col: string, val: string) => {
          eqCalls.push([col, val])
          return chain
        },
        select: vi.fn(async () => ({ data: [], error: null })),
      }
      return chain
    })

    const adminMock = {
      from: (table: string) => {
        if (table === 'events') {
          return {
            upsert: eventsUpsert,
            select: () => ({
              eq: () => ({
                eq: () => ({
                  limit: async () => ({ data: [], error: null }),
                }),
              }),
            }),
          }
        }
        if (table === 'progress') {
          return {
            upsert: progressUpsert,
            update: progressUpdate,
            select: () => ({
              eq: async () => ({
                data: [{ formula_id: 'cross-entropy', status: 'read', first_read_at: null }],
                error: null,
              }),
            }),
          }
        }
        if (table === 'profiles' || table === 'streaks') {
          return {
            select: () => ({
              eq: () => ({ maybeSingle: async () => ({ data: null, error: null }) }),
            }),
            upsert: async () => ({ error: null }),
          }
        }
        if (table === 'user_badges') {
          return {
            select: () => ({ eq: async () => ({ data: [], error: null }) }),
            upsert: () => ({ select: async () => ({ data: [], error: null }) }),
          }
        }
        if (table === 'badges') {
          return { upsert: async () => ({ error: null }) }
        }
        throw new Error(`Unexpected table ${table}`)
      },
    }

    const ok = await processEventsBatch(
      {
        events: [
          {
            client_event_id: '22222222-2222-4222-8222-222222222222',
            type: 'read_complete',
            formula_id: 'cross-entropy',
          },
        ],
      },
      {
        getAuthenticatedUser: async () => ({ id: 'user-1' }),
        getAdminClient: () => adminMock as never,
      }
    )

    expect(ok.status).toBe(200)
    expect(eventsUpsert).toHaveBeenCalledTimes(1)
    expect(progressUpsert).toHaveBeenCalledTimes(1)
    expect(eqCalls).toContainEqual(['status', 'unseen'])
  })
})
