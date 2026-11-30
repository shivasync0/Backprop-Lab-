import 'server-only'

import type { SupabaseClient, User } from '@supabase/supabase-js'
import { NextResponse } from 'next/server'
import { z } from 'zod'
import type { CommunityLiveResponse } from '@/lib/community-pulse'
import { checkRateLimit } from './rate-limit'
import type { Database } from '@/types'

const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000

export interface PresenceDeps {
  resolveUser: () => Promise<User | null>
  getAdminClient: () => SupabaseClient<Database> | null
  now?: () => Date
  random?: () => number
}

export async function handlePresenceHeartbeat(deps: PresenceDeps): Promise<NextResponse> {
  const user = await deps.resolveUser()
  if (!user) {
    return NextResponse.json(
      { ok: false, reason: 'unauthenticated' },
      { status: 200, headers: { 'Cache-Control': 'no-store' } }
    )
  }

  const rl = checkRateLimit(`presence-heartbeat:${user.id}`, {
    maxRequests: 3,
    windowMs: 60_000,
  })
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'HEARTBEAT RATE LIMIT EXCEEDED.' },
      {
        status: 429,
        headers: {
          'Cache-Control': 'no-store',
          'Retry-After': String(rl.retryAfterSeconds),
        },
      }
    )
  }

  const admin = deps.getAdminClient()
  if (!admin) {
    return NextResponse.json(
      { ok: false, reason: 'unconfigured' },
      { status: 200, headers: { 'Cache-Control': 'no-store' } }
    )
  }

  try {
    const { data: profileRow } = await admin
      .from('profiles')
      .select('count_me_in_live')
      .eq('id', user.id)
      .maybeSingle()

    if (profileRow && profileRow.count_me_in_live === false) {
      return NextResponse.json(
        { ok: true, optedOut: true },
        { status: 200, headers: { 'Cache-Control': 'no-store' } }
      )
    }

    const { data: existingPresence } = await admin
      .from('presence')
      .select('opted_out')
      .eq('user_id', user.id)
      .maybeSingle()

    if (existingPresence && existingPresence.opted_out === true) {
      return NextResponse.json(
        { ok: true, optedOut: true },
        { status: 200, headers: { 'Cache-Control': 'no-store' } }
      )
    }

    const nowDate = deps.now ? deps.now() : new Date()
    const { error } = await admin.from('presence').upsert(
      {
        user_id: user.id,
        last_seen_at: nowDate.toISOString(),
        opted_out: false,
      },
      { onConflict: 'user_id' }
    )

    if (error) {
      return NextResponse.json(
        { ok: false },
        { status: 200, headers: { 'Cache-Control': 'no-store' } }
      )
    }

    // Opportunistic cleanup (~1% of heartbeats): remove presence rows older than 24h.
    const rng = deps.random ? deps.random() : Math.random()
    if (rng < 0.01) {
      const cutoffIso = new Date(nowDate.getTime() - TWENTY_FOUR_HOURS_MS).toISOString()
      await admin.from('presence').delete().lt('last_seen_at', cutoffIso)
    }

    return NextResponse.json(
      { ok: true, optedOut: false },
      { status: 200, headers: { 'Cache-Control': 'no-store' } }
    )
  } catch {
    return NextResponse.json(
      { ok: false },
      { status: 200, headers: { 'Cache-Control': 'no-store' } }
    )
  }
}

const optOutSchema = z.object({
  countMeInLive: z.boolean(),
})

export async function handlePresenceOptOut(
  rawBody: unknown,
  deps: PresenceDeps
): Promise<NextResponse> {
  const user = await deps.resolveUser()
  if (!user) {
    return NextResponse.json(
      { error: 'SIGN IN OR GUEST SESSION REQUIRED.' },
      { status: 401, headers: { 'Cache-Control': 'no-store' } }
    )
  }

  const parsed = optOutSchema.safeParse(rawBody)
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'INVALID OPT-OUT PAYLOAD.' },
      { status: 400, headers: { 'Cache-Control': 'no-store' } }
    )
  }

  const admin = deps.getAdminClient()
  if (!admin) {
    return NextResponse.json(
      { error: 'DATABASE NOT CONFIGURED.' },
      { status: 503, headers: { 'Cache-Control': 'no-store' } }
    )
  }

  const { countMeInLive } = parsed.data

  await admin
    .from('profiles')
    .update({ count_me_in_live: countMeInLive })
    .eq('id', user.id)

  if (!countMeInLive) {
    await admin.from('presence').delete().eq('user_id', user.id)
  } else {
    const nowDate = deps.now ? deps.now() : new Date()
    await admin.from('presence').upsert(
      {
        user_id: user.id,
        last_seen_at: nowDate.toISOString(),
        opted_out: false,
      },
      { onConflict: 'user_id' }
    )
  }

  return NextResponse.json(
    { ok: true, countMeInLive },
    { status: 200, headers: { 'Cache-Control': 'no-store' } }
  )
}

export async function fetchCommunityLivePayload(
  supabase: SupabaseClient<Database> | null
): Promise<CommunityLiveResponse> {
  if (!supabase) return { available: false }

  try {
    const { data, error } = await supabase.rpc('community_live')
    if (error || !data) return { available: false }

    const row = Array.isArray(data) ? data[0] : data
    if (!row || typeof row !== 'object') return { available: false }

    const active_now = Math.max(0, Math.trunc(Number(row.active_now ?? 0)))
    const visitors_today = Math.max(0, Math.trunc(Number(row.visitors_today ?? 0)))
    const learners_today = Math.max(0, Math.trunc(Number(row.learners_today ?? 0)))
    const mastered_24h = Math.max(0, Math.trunc(Number(row.mastered_24h ?? 0)))

    const rawHours = Array.isArray(row.learners_by_hour) ? row.learners_by_hour : []
    const learners_by_hour = Array.from({ length: 24 }, (_, idx) => {
      const val = Number(rawHours[idx] ?? 0)
      return Number.isFinite(val) ? Math.max(0, Math.trunc(val)) : 0
    })

    if (
      !Number.isFinite(active_now) ||
      !Number.isFinite(visitors_today) ||
      !Number.isFinite(learners_today) ||
      !Number.isFinite(mastered_24h)
    ) {
      return { available: false }
    }

    return {
      available: true,
      active_now,
      visitors_today,
      learners_today,
      mastered_24h,
      learners_by_hour,
    }
  } catch {
    return { available: false }
  }
}
