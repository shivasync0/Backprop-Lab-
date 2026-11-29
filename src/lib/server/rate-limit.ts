import 'server-only'

export interface RateLimitConfig {
  maxRequests: number
  windowMs: number
}

export interface RateLimitResult {
  allowed: boolean
  remaining: number
  retryAfterSeconds: number
}

const buckets = new Map<string, number[]>()

/**
 * In-memory sliding-window rate limiter keyed by route + user/IP identifier.
 * Keeps per-instance abuse in check across mutating and expensive endpoints.
 */
export function checkRateLimit(
  key: string,
  config: RateLimitConfig,
  nowMs: number = Date.now()
): RateLimitResult {
  const cutoff = nowMs - config.windowMs
  const existing = buckets.get(key)
  const recent = existing ? existing.filter((ts) => ts > cutoff) : []

  if (recent.length >= config.maxRequests) {
    const oldest = recent[0] ?? nowMs
    const retryAfterMs = Math.max(1_000, oldest + config.windowMs - nowMs)
    buckets.set(key, recent)
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.ceil(retryAfterMs / 1_000),
    }
  }

  recent.push(nowMs)
  buckets.set(key, recent)

  // Periodically prune stale keys to keep memory bounded
  if (buckets.size > 5_000) {
    buckets.forEach((timestamps, k) => {
      if (timestamps.every((ts) => ts <= cutoff)) {
        buckets.delete(k)
      }
    })
  }

  return {
    allowed: true,
    remaining: Math.max(0, config.maxRequests - recent.length),
    retryAfterSeconds: 0,
  }
}

export function resetRateLimitsForTest(): void {
  buckets.clear()
}
