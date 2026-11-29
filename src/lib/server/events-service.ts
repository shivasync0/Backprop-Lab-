import 'server-only'

import type { SupabaseClient } from '@supabase/supabase-js'
import type { AwardedBadgePayload } from '@/lib/badges'
import { eventsBatchSchema, type TrackEventInput } from '@/lib/events-schema'
import {
  recordQualifyingActivity,
  type QualifyingActivityResult,
} from '@/lib/server/gamification-service'
import type { QualifyingEventKind } from '@/lib/streaks'
import { FORMULAS_BY_ID } from '@/lib/generated'
import type { Database, Json } from '@/types'

export interface EventsRouteDeps {
  getAuthenticatedUser: () => Promise<{ id: string } | null>
  getAdminClient: () => SupabaseClient<Database>
  now?: () => Date
  recordActivity?: (
    admin: SupabaseClient<Database>,
    userId: string,
    eventKind: QualifyingEventKind,
    options?: { now?: Date }
  ) => Promise<QualifyingActivityResult>
}

export interface EventsRouteResult {
  status: number
  body: Record<string, unknown>
}

/**
 * Transitions progress to 'read' ONLY if the user has no row yet or current status is 'unseen'.
 * Never downgrades 'read', 'practiced', or 'mastered'.
 */
export async function markFormulaReadIfUnseen(
  admin: SupabaseClient<Database>,
  userId: string,
  formulaId: string,
  timestampIso: string
): Promise<{ updated: boolean; error?: string }> {
  // 1. Ensure a row exists (atomic insert; ignored if user already has a row)
  const { data: insertedRows, error: insertError } = await admin
    .from('progress')
    .upsert(
      {
        user_id: userId,
        formula_id: formulaId,
        status: 'read',
        first_read_at: timestampIso,
      },
      {
        onConflict: 'user_id,formula_id',
        ignoreDuplicates: true,
      }
    )
    .select('formula_id')

  if (insertError) {
    return { updated: false, error: insertError.message }
  }

  // 2. If a row already existed with status = 'unseen', promote it to 'read'.
  // Rows at 'read', 'practiced', or 'mastered' do not match the filter and remain untouched.
  const { data: updatedRows, error: updateError } = await admin
    .from('progress')
    .update({
      status: 'read',
      first_read_at: timestampIso,
    })
    .eq('user_id', userId)
    .eq('formula_id', formulaId)
    .eq('status', 'unseen')
    .select('formula_id')

  if (updateError) {
    return { updated: false, error: updateError.message }
  }

  return { updated: (insertedRows?.length ?? 0) > 0 || (updatedRows?.length ?? 0) > 0 }
}

/**
 * Transitions progress to 'practiced' ONLY if no row exists yet or current status is 'unseen' or 'read'.
 * Never downgrades 'mastered' or overwrites existing 'practiced' timestamps.
 */
export async function markFormulaPracticedIfReadOrUnseen(
  admin: SupabaseClient<Database>,
  userId: string,
  formulaId: string,
  timestampIso: string
): Promise<{ updated: boolean; error?: string }> {
  const { data: insertedRows, error: insertError } = await admin
    .from('progress')
    .upsert(
      {
        user_id: userId,
        formula_id: formulaId,
        status: 'practiced',
        practiced_at: timestampIso,
      },
      {
        onConflict: 'user_id,formula_id',
        ignoreDuplicates: true,
      }
    )
    .select('formula_id')

  if (insertError) {
    return { updated: false, error: insertError.message }
  }

  const { data: updatedRows, error: updateError } = await admin
    .from('progress')
    .update({
      status: 'practiced',
      practiced_at: timestampIso,
    })
    .eq('user_id', userId)
    .eq('formula_id', formulaId)
    .in('status', ['unseen', 'read'])
    .select('formula_id')

  if (updateError) {
    return { updated: false, error: updateError.message }
  }

  return { updated: (insertedRows?.length ?? 0) > 0 || (updatedRows?.length ?? 0) > 0 }
}

/**
 * Core handler for POST /api/events.
 * Validates batch (max 50, allowlisted types), enforces authenticated user,
 * inserts idempotent events, and promotes unseen progress on read_complete.
 */
export async function processEventsBatch(
  rawBody: unknown,
  deps: EventsRouteDeps
): Promise<EventsRouteResult> {
  const user = await deps.getAuthenticatedUser()
  if (!user) {
    return {
      status: 401,
      body: { error: 'NOT SIGNED IN. RELOAD OR SIGN IN AS GUEST TO RECORD ACTIVITY.' },
    }
  }

  const parsed = eventsBatchSchema.safeParse(rawBody)
  if (!parsed.success) {
    return {
      status: 400,
      body: {
        error: 'INVALID EVENT BATCH. CHECK EVENT PAYLOAD FIELDS AND RETRY.',
        issues: parsed.error.issues.map((i) => ({
          path: i.path.join('.'),
          message: i.message,
        })),
      },
    }
  }

  const unknownFormulaEvent = parsed.data.events.find(
    (evt) => evt.formula_id != null && !FORMULAS_BY_ID[evt.formula_id]
  )
  if (unknownFormulaEvent) {
    return {
      status: 400,
      body: {
        error: `UNKNOWN FORMULA "${unknownFormulaEvent.formula_id}". SEND ONLY VALID CURRICULUM IDS.`,
      },
    }
  }

  const admin = deps.getAdminClient()
  const nowDate = deps.now ? deps.now() : new Date()
  const nowIso = nowDate.toISOString()

  // Always stamp created_at server-side so clients cannot backdate streaks or heatmap history.
  const rows: Database['public']['Tables']['events']['Insert'][] = parsed.data.events.map(
    (evt: TrackEventInput) => ({
      user_id: user.id,
      formula_id: evt.formula_id ?? null,
      type: evt.type,
      payload: evt.payload as Json,
      client_event_id: evt.client_event_id,
      created_at: nowIso,
    })
  )

  // Insert idempotently using unique constraint (user_id, client_event_id)
  const { error: eventsError } = await admin.from('events').upsert(rows, {
    onConflict: 'user_id,client_event_id',
    ignoreDuplicates: true,
  })

  if (eventsError) {
    return { status: 500, body: { error: 'COULD NOT SAVE EVENTS. QUEUE WILL RETRY.' } }
  }

  // Promote unseen progress to 'read' for any read_complete events with a formula_id
  const readCompleteFormulaIds = Array.from(
    new Set(
      parsed.data.events
        .filter((e) => e.type === 'read_complete' && Boolean(e.formula_id))
        .map((e) => e.formula_id as string)
    )
  )

  for (const formulaId of readCompleteFormulaIds) {
    const res = await markFormulaReadIfUnseen(admin, user.id, formulaId, nowIso)
    if (res.error) {
      return {
        status: 500,
        body: { error: 'COULD NOT UPDATE READ STATE. RELOAD OR RETRY IN A MOMENT.' },
      }
    }
  }

  // Upgrade unseen/read progress to 'practiced' for any snippet_run events with a formula_id
  const snippetRunFormulaIds = Array.from(
    new Set(
      parsed.data.events
        .filter((e) => e.type === 'snippet_run' && Boolean(e.formula_id))
        .map((e) => e.formula_id as string)
    )
  )

  for (const formulaId of snippetRunFormulaIds) {
    const res = await markFormulaPracticedIfReadOrUnseen(admin, user.id, formulaId, nowIso)
    if (res.error) {
      return {
        status: 500,
        body: { error: 'COULD NOT UPDATE PRACTICED STATE. RUN THE SNIPPET AGAIN.' },
      }
    }
  }

  const recordFn = deps.recordActivity ?? recordQualifyingActivity
  const awardedMap = new Map<string, AwardedBadgePayload>()
  let latestStreak: QualifyingActivityResult['streak'] | null = null

  const qualifyingKinds: QualifyingEventKind[] = []
  if (readCompleteFormulaIds.length > 0) qualifyingKinds.push('read_complete')
  if (snippetRunFormulaIds.length > 0) qualifyingKinds.push('snippet_run')

  for (const kind of qualifyingKinds) {
    const activityRes = await recordFn(admin, user.id, kind, { now: nowDate })
    latestStreak = activityRes.streak
    for (const badge of activityRes.awardedBadges) {
      awardedMap.set(badge.id, badge)
    }
  }

  return {
    status: 200,
    body: {
      accepted: rows.length,
      markedRead: readCompleteFormulaIds,
      markedPracticed: snippetRunFormulaIds,
      streak: latestStreak,
      awardedBadges: Array.from(awardedMap.values()),
    },
  }
}
