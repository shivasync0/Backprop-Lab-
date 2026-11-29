import { describe, it, expect, beforeEach, vi } from 'vitest'

vi.mock('server-only', () => ({}))

import { readdirSync, readFileSync } from 'fs'
import { join } from 'path'
import { processEventsBatch } from '@/lib/server/events-service'
import { checkRateLimit, resetRateLimitsForTest } from '@/lib/server/rate-limit'
import { toClientQuizQuestions } from '@/lib/quiz-questions'
import { FORMULAS_INDEX } from '@/lib/generated'

function walkFiles(dir: string): string[] {
  const results: string[] = []
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) {
      results.push(...walkFiles(full))
    } else if (entry.name.endsWith('.ts') || entry.name.endsWith('.tsx')) {
      results.push(full)
    }
  }
  return results
}

describe('Security audit invariants', () => {
  beforeEach(() => {
    resetRateLimitsForTest()
  })

  it('never imports SUPABASE_SERVICE_ROLE_KEY or supabaseAdmin in client code or worker', () => {
    const clientDirs = [
      join(process.cwd(), 'src', 'components'),
      join(process.cwd(), 'src', 'hooks'),
      join(process.cwd(), 'src', 'lib', 'client'),
      join(process.cwd(), 'src', 'workers'),
    ]

    for (const dir of clientDirs) {
      for (const file of walkFiles(dir)) {
        const content = readFileSync(file, 'utf-8')
        expect(content, `${file} must not reference SUPABASE_SERVICE_ROLE_KEY`).not.toContain(
          'SUPABASE_SERVICE_ROLE_KEY'
        )
        expect(content, `${file} must not import supabaseAdmin`).not.toContain('supabaseAdmin')
        expect(content, `${file} must not call createSupabaseAdminClient`).not.toContain(
          'createSupabaseAdminClient'
        )
      }
    }

    for (const file of walkFiles(join(process.cwd(), 'src'))) {
      const content = readFileSync(file, 'utf-8')
      if (content.startsWith("'use client'") || content.startsWith('"use client"')) {
        expect(content, `${file} ('use client') must not reference service role`).not.toContain(
          'SUPABASE_SERVICE_ROLE_KEY'
        )
        expect(content, `${file} ('use client') must not import supabaseAdmin`).not.toContain(
          'supabaseAdmin'
        )
      }
    }
  })

  it('strips correctIndex, answer, and explanation from every client quiz payload', () => {
    for (const formula of FORMULAS_INDEX) {
      const clientQs = toClientQuizQuestions(formula.quiz)
      const serialized = JSON.stringify(clientQs)
      expect(serialized).not.toContain('correctIndex')
      expect(serialized).not.toContain('"answer"')
      expect(serialized).not.toContain('explanation')
    }
  })

  it('locks down SQL RLS, column privileges, and RPC grants against client tampering', () => {
    const hardeningSql = readFileSync(
      join(process.cwd(), 'supabase', 'migrations', '00012_security_hardening.sql'),
      'utf-8'
    )
    const adminSql = readFileSync(
      join(process.cwd(), 'supabase', 'migrations', '00010_admin_analytics.sql'),
      'utf-8'
    )
    const lbSql = readFileSync(
      join(process.cwd(), 'supabase', 'migrations', '00011_opt_in_leaderboard.sql'),
      'utf-8'
    )

    expect(hardeningSql).toMatch(/revoke update \(id, created_at\) on public\.profiles/i)
    expect(hardeningSql).toMatch(
      /revoke select \(timezone, leaderboard_opt_in, created_at\) on public\.profiles from anon/i
    )
    expect(hardeningSql).toMatch(/events_type_valid/i)
    expect(hardeningSql).toMatch(/events_payload_size_valid/i)
    expect(adminSql).toMatch(/revoke all on function public\.admin_get_active_users/i)
    expect(lbSql).toMatch(/revoke all on function public\.get_opt_in_leaderboard/i)
  })

  it('rejects unknown formula_id and ignores client-spoofed created_at in events-service', async () => {
    const insertedRows: Array<Record<string, unknown>> = []
    const adminStub = {
      from: (table: string) => ({
        upsert: async (rows: Array<Record<string, unknown>>) => {
          if (table === 'events') insertedRows.push(...rows)
          return { error: null }
        },
        select: () => ({
          eq: () => ({
            eq: () => ({
              maybeSingle: async () => ({ data: null, error: null }),
            }),
          }),
        }),
      }),
    }

    const unknownRes = await processEventsBatch(
      {
        events: [
          {
            client_event_id: '11111111-1111-4111-8111-111111111111',
            type: 'read_complete',
            formula_id: 'forged-formula-id',
            payload: {},
          },
        ],
      },
      {
        getAuthenticatedUser: async () => ({ id: 'u-sec-1' }),
        getAdminClient: () => adminStub as never,
      }
    )
    expect(unknownRes.status).toBe(400)

    const fixedNow = new Date('2026-11-29T12:00:00.000Z')
    const validRes = await processEventsBatch(
      {
        events: [
          {
            client_event_id: '22222222-2222-4222-8222-222222222222',
            type: 'page_view',
            formula_id: 'cross-entropy',
            created_at: '2020-01-01T00:00:00.000Z',
            payload: {},
          },
        ],
      },
      {
        getAuthenticatedUser: async () => ({ id: 'u-sec-1' }),
        getAdminClient: () => adminStub as never,
        now: () => fixedNow,
      }
    )
    expect(validRes.status).toBe(200)
    expect(insertedRows[0]?.created_at).toBe('2026-11-29T12:00:00.000Z')
  })

  it('sandboxes network APIs inside pyodide.worker.ts', () => {
    const workerSrc = readFileSync(
      join(process.cwd(), 'src', 'workers', 'pyodide.worker.ts'),
      'utf-8'
    )
    expect(workerSrc).toContain('installNetworkSandbox()')
    expect(workerSrc).toContain('workerScope.XMLHttpRequest = blocked')
    expect(workerSrc).toContain('workerScope.WebSocket = blocked')
    expect(workerSrc).toContain('workerScope.EventSource = blocked')
    expect(workerSrc).toContain('workerScope.importScripts = blocked')
  })

  it('enforces sliding-window rate limits cleanly', () => {
    const r1 = checkRateLimit('test:user-1', { maxRequests: 2, windowMs: 60_000 }, 1_000)
    const r2 = checkRateLimit('test:user-1', { maxRequests: 2, windowMs: 60_000 }, 2_000)
    const r3 = checkRateLimit('test:user-1', { maxRequests: 2, windowMs: 60_000 }, 3_000)

    expect(r1.allowed).toBe(true)
    expect(r2.allowed).toBe(true)
    expect(r3.allowed).toBe(false)
    expect(r3.retryAfterSeconds).toBeGreaterThanOrEqual(58)
  })
})
