import { notifyBadgesEarned, type AwardedBadgePayload } from '@/lib/badges'
import type { TrackableEventType, TrackEventInput } from '@/lib/events-schema'

const VALID_EVENT_TYPES = new Set<string>([
  'page_view',
  'read_complete',
  'snippet_run',
  'snippet_edit',
  'quiz_start',
  'quiz_submit',
  'support_click',
])
const MAX_EVENT_BATCH_SIZE = 50
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function parseStoredEvent(raw: unknown): TrackEventInput | null {
  if (!raw || typeof raw !== 'object') return null
  const obj = raw as Record<string, unknown>
  if (typeof obj.client_event_id !== 'string' || !UUID_RE.test(obj.client_event_id)) return null
  if (typeof obj.type !== 'string' || !VALID_EVENT_TYPES.has(obj.type)) return null
  const formulaId =
    obj.formula_id === undefined || obj.formula_id === null
      ? null
      : typeof obj.formula_id === 'string'
        ? obj.formula_id
        : null
  const payload =
    obj.payload && typeof obj.payload === 'object' && !Array.isArray(obj.payload)
      ? (obj.payload as Record<string, unknown>)
      : {}
  return {
    client_event_id: obj.client_event_id,
    type: obj.type as TrackableEventType,
    formula_id: formulaId,
    payload,
    ...(typeof obj.created_at === 'string' ? { created_at: obj.created_at } : {}),
  }
}

const DEFAULT_STORAGE_KEY = 'backprop_event_queue_v1'
const DEFAULT_ENDPOINT = '/api/events'
const DEFAULT_FLUSH_INTERVAL_MS = 5_000
const DEFAULT_BASE_BACKOFF_MS = 1_000
const DEFAULT_MAX_BACKOFF_MS = 30_000
const DEFAULT_MAX_RETRIES = 5

export interface EventTrackerOptions {
  endpoint?: string
  storageKey?: string
  flushIntervalMs?: number
  baseBackoffMs?: number
  maxBackoffMs?: number
  maxRetries?: number
  fetchFn?: typeof fetch
  sendBeaconFn?: (url: string, data?: BodyInit | null) => boolean
  storage?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null
}

function generateUuid(): string {
  if (
    typeof globalThis.crypto !== 'undefined' &&
    typeof globalThis.crypto.randomUUID === 'function'
  ) {
    return globalThis.crypto.randomUUID()
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (char) => {
    const r = Math.floor(Math.random() * 16)
    const v = char === 'x' ? r : (r & 0x3) | 0x8
    return v.toString(16)
  })
}

export interface EventTracker {
  track: (
    type: TrackableEventType,
    formulaId?: string | null,
    payload?: Record<string, unknown>
  ) => TrackEventInput
  flush: (options?: { useBeacon?: boolean }) => Promise<boolean>
  start: () => void
  stop: () => void
  getQueue: () => readonly TrackEventInput[]
  clear: () => void
}

/**
 * Creates a client event tracker that queues in memory + localStorage,
 * batches every 5s and on visibilitychange / pagehide (sendBeacon + fetch fallback),
 * attaches client_event_id UUIDs, and retries transient failures with exponential backoff.
 */
export function createEventTracker(options: EventTrackerOptions = {}): EventTracker {
  const endpoint = options.endpoint ?? DEFAULT_ENDPOINT
  const storageKey = options.storageKey ?? DEFAULT_STORAGE_KEY
  const flushIntervalMs = options.flushIntervalMs ?? DEFAULT_FLUSH_INTERVAL_MS
  const baseBackoffMs = options.baseBackoffMs ?? DEFAULT_BASE_BACKOFF_MS
  const maxBackoffMs = options.maxBackoffMs ?? DEFAULT_MAX_BACKOFF_MS
  const maxRetries = options.maxRetries ?? DEFAULT_MAX_RETRIES

  function resolveStorage(): Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null {
    if (options.storage !== undefined) return options.storage
    try {
      return typeof window !== 'undefined' ? window.localStorage : null
    } catch {
      return null
    }
  }

  function loadFromStorage(): TrackEventInput[] {
    const store = resolveStorage()
    if (!store) return []
    try {
      const raw = store.getItem(storageKey)
      if (!raw) return []
      const parsed: unknown = JSON.parse(raw)
      if (!Array.isArray(parsed)) return []

      const valid: TrackEventInput[] = []
      const seenIds = new Set<string>()
      for (const item of parsed) {
        const parsedEvent = parseStoredEvent(item)
        if (parsedEvent && !seenIds.has(parsedEvent.client_event_id)) {
          seenIds.add(parsedEvent.client_event_id)
          valid.push(parsedEvent)
        }
      }
      return valid
    } catch {
      return []
    }
  }

  function persistToStorage(items: readonly TrackEventInput[]): void {
    const store = resolveStorage()
    if (!store) return
    try {
      if (items.length === 0) {
        store.removeItem(storageKey)
      } else {
        store.setItem(storageKey, JSON.stringify(items))
      }
    } catch {
      // Ignore storage quota or private browsing errors
    }
  }

  let queue: TrackEventInput[] = []
  let initialized = false
  let started = false
  let inFlight = false
  let retryCount = 0
  let batchTimer: ReturnType<typeof setTimeout> | null = null
  let retryTimer: ReturnType<typeof setTimeout> | null = null

  function ensureInitialized(): void {
    if (initialized) return
    initialized = true
    const stored = loadFromStorage()
    if (stored.length > 0) {
      const existingIds = new Set(queue.map((e) => e.client_event_id))
      queue = [...stored.filter((e) => !existingIds.has(e.client_event_id)), ...queue]
      persistToStorage(queue)
    }
  }

  function clearTimers(): void {
    if (batchTimer !== null) {
      clearTimeout(batchTimer)
      batchTimer = null
    }
    if (retryTimer !== null) {
      clearTimeout(retryTimer)
      retryTimer = null
    }
  }

  function scheduleBatchFlush(): void {
    if (batchTimer !== null || retryTimer !== null || queue.length === 0) return
    batchTimer = setTimeout(() => {
      batchTimer = null
      void flush({ useBeacon: false })
    }, flushIntervalMs)
  }

  function scheduleRetryFlush(): void {
    if (retryTimer !== null || queue.length === 0 || retryCount > maxRetries) return
    const delay = Math.min(maxBackoffMs, baseBackoffMs * Math.pow(2, Math.max(0, retryCount - 1)))
    retryTimer = setTimeout(() => {
      retryTimer = null
      void flush({ useBeacon: false })
    }, delay)
  }

  function handleVisibilityChange(): void {
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
      void flush({ useBeacon: true })
    }
  }

  function handlePageHide(): void {
    void flush({ useBeacon: true })
  }

  function start(): void {
    ensureInitialized()
    if (!started && typeof window !== 'undefined' && typeof document !== 'undefined') {
      started = true
      document.addEventListener('visibilitychange', handleVisibilityChange)
      window.addEventListener('pagehide', handlePageHide)
    }
    if (queue.length > 0) {
      scheduleBatchFlush()
    }
  }

  function stop(): void {
    clearTimers()
    if (started && typeof window !== 'undefined' && typeof document !== 'undefined') {
      started = false
      document.removeEventListener('visibilitychange', handleVisibilityChange)
      window.removeEventListener('pagehide', handlePageHide)
    }
  }

  function track(
    type: TrackableEventType,
    formulaId: string | null = null,
    payload: Record<string, unknown> = {}
  ): TrackEventInput {
    ensureInitialized()
    start()

    const event: TrackEventInput = {
      client_event_id: generateUuid(),
      type,
      formula_id: formulaId,
      payload,
      created_at: new Date().toISOString(),
    }

    queue.push(event)
    persistToStorage(queue)
    scheduleBatchFlush()

    return event
  }

  async function flush(flushOptions?: { useBeacon?: boolean }): Promise<boolean> {
    ensureInitialized()
    if (inFlight || queue.length === 0) {
      return queue.length === 0
    }

    if (batchTimer !== null) {
      clearTimeout(batchTimer)
      batchTimer = null
    }

    const batch = queue.slice(0, MAX_EVENT_BATCH_SIZE)
    const body = JSON.stringify({ events: batch })

    // Try navigator.sendBeacon on page lifecycle exit / tab hide
    if (flushOptions?.useBeacon) {
      const beaconFn =
        options.sendBeaconFn ??
        (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function'
          ? navigator.sendBeacon.bind(navigator)
          : null)

      if (beaconFn) {
        const blob = new Blob([body], { type: 'application/json' })
        const sent = beaconFn(endpoint, blob)
        if (sent) {
          queue = queue.slice(batch.length)
          persistToStorage(queue)
          retryCount = 0
          if (queue.length > 0) {
            return flush({ useBeacon: true })
          }
          return true
        }
      }
    }

    const fetchImpl =
      options.fetchFn ??
      (typeof globalThis.fetch === 'function' ? globalThis.fetch.bind(globalThis) : null)

    if (!fetchImpl) {
      return false
    }

    inFlight = true
    try {
      const response = await fetchImpl(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body,
        keepalive: Boolean(flushOptions?.useBeacon),
      })

      if (response.ok) {
        try {
          if (typeof response.json === 'function') {
            const payload = (await response.json()) as {
              awardedBadges?: AwardedBadgePayload[]
            } | null
            if (Array.isArray(payload?.awardedBadges) && payload.awardedBadges.length > 0) {
              notifyBadgesEarned(payload.awardedBadges)
            }
          }
        } catch {
          // Ignore empty or non-JSON success bodies
        }

        queue = queue.slice(batch.length)
        persistToStorage(queue)
        retryCount = 0
        inFlight = false

        if (queue.length > 0) {
          return await flush({ useBeacon: false })
        }
        return true
      }

      // Drop permanently malformed batches (400), retry auth/rate-limit/server errors
      if (response.status === 400) {
        queue = queue.slice(batch.length)
        persistToStorage(queue)
        retryCount = 0
        inFlight = false
        return false
      }

      retryCount += 1
      inFlight = false
      scheduleRetryFlush()
      return false
    } catch {
      retryCount += 1
      inFlight = false
      scheduleRetryFlush()
      return false
    }
  }

  function clear(): void {
    clearTimers()
    queue = []
    retryCount = 0
    persistToStorage([])
  }

  return {
    track,
    flush,
    start,
    stop,
    getQueue: () => [...queue],
    clear,
  }
}

export const eventTracker = createEventTracker()

export function trackPageView(
  formulaId: string | null = null,
  payload: Record<string, unknown> = {}
) {
  return eventTracker.track('page_view', formulaId, payload)
}

export function trackReadComplete(formulaId: string, payload: Record<string, unknown> = {}) {
  return eventTracker.track('read_complete', formulaId, payload)
}

export function trackSnippetRun(formulaId: string, payload: Record<string, unknown> = {}) {
  return eventTracker.track('snippet_run', formulaId, payload)
}

export function trackSnippetEdit(formulaId: string, payload: Record<string, unknown> = {}) {
  return eventTracker.track('snippet_edit', formulaId, payload)
}

export function trackQuizStart(formulaId: string, payload: Record<string, unknown> = {}) {
  return eventTracker.track('quiz_start', formulaId, payload)
}

export function trackQuizSubmit(formulaId: string, payload: Record<string, unknown> = {}) {
  return eventTracker.track('quiz_submit', formulaId, payload)
}
