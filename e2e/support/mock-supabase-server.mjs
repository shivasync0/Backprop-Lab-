import http from 'node:http'
import crypto from 'node:crypto'

function base64UrlEncode(input) {
  return Buffer.from(input)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '')
}

function makeJwt(user) {
  const nowSec = Math.floor(Date.now() / 1000)
  const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }))
  const payload = base64UrlEncode(
    JSON.stringify({
      aud: 'authenticated',
      exp: nowSec + 3600,
      iat: nowSec,
      sub: user.id,
      email: user.email ?? '',
      role: 'authenticated',
      aal: 'aal1',
      amr: [{ method: 'anonymous', timestamp: nowSec }],
      session_id: user.sessionId,
      is_anonymous: Boolean(user.is_anonymous),
    })
  )
  const sig = base64UrlEncode(
    crypto.createHmac('sha256', 'e2e-test-secret').update(`${header}.${payload}`).digest()
  )
  return `${header}.${payload}.${sig}`
}

function decodeJwtSub(authHeader) {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null
  const token = authHeader.slice(7).trim()
  const parts = token.split('.')
  if (parts.length < 2) return null
  try {
    const json = Buffer.from(parts[1].replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString(
      'utf8'
    )
    const parsed = JSON.parse(json)
    return typeof parsed.sub === 'string' ? parsed.sub : null
  } catch {
    return null
  }
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = []
    req.on('data', (chunk) => chunks.push(chunk))
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8').trim()
      if (!raw) {
        resolve({})
        return
      }
      try {
        resolve(JSON.parse(raw))
      } catch (err) {
        reject(err)
      }
    })
    req.on('error', reject)
  })
}

function sendJson(res, status, body, extraHeaders = {}) {
  const payload = body === undefined ? '' : JSON.stringify(body)
  res.writeHead(status, {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET,POST,PATCH,PUT,DELETE,OPTIONS',
    'Access-Control-Allow-Headers':
      'authorization,apikey,content-type,prefer,x-client-info,x-supabase-api-version,accept,accept-profile,content-profile',
    'Access-Control-Expose-Headers': 'Content-Range',
    ...extraHeaders,
  })
  res.end(payload)
}

function parseFilterValue(raw) {
  if (raw === 'null') return null
  if (raw === 'true') return true
  if (raw === 'false') return false
  return raw
}

function matchesFilters(row, searchParams) {
  for (const [key, value] of searchParams.entries()) {
    if (key === 'select' || key === 'order' || key === 'limit' || key === 'on_conflict') {
      continue
    }
    const rowVal = row[key]
    if (value.startsWith('eq.')) {
      if (String(rowVal) !== value.slice(3)) return false
    } else if (value.startsWith('gte.')) {
      if (rowVal == null || String(rowVal) < value.slice(4)) return false
    } else if (value.startsWith('gt.')) {
      if (rowVal == null || String(rowVal) <= value.slice(3)) return false
    } else if (value.startsWith('lt.')) {
      if (rowVal == null || String(rowVal) >= value.slice(3)) return false
    } else if (value.startsWith('lte.')) {
      if (rowVal == null || String(rowVal) > value.slice(4)) return false
    } else if (value.startsWith('is.')) {
      const target = parseFilterValue(value.slice(3))
      if ((rowVal ?? null) !== target) return false
    } else if (value.startsWith('not.is.')) {
      const target = parseFilterValue(value.slice(7))
      if ((rowVal ?? null) === target) return false
    }
  }
  return true
}

function sortRows(rows, orderParam) {
  if (!orderParam) return rows
  const [col, dir] = orderParam.split('.')
  const desc = dir === 'desc'
  return [...rows].sort((a, b) => {
    const av = a[col]
    const bv = b[col]
    if (av === bv) return 0
    if (av == null) return 1
    if (bv == null) return -1
    return desc ? (String(bv) > String(av) ? 1 : -1) : String(av) > String(bv) ? 1 : -1
  })
}

/**
 * Starts a local Supabase Auth + PostgREST mock HTTP server for Playwright E2E tests.
 */
export async function startMockSupabaseServer() {
  const users = new Map()
  const tables = {
    profiles: [],
    progress: [],
    events: [],
    quiz_attempts: [],
    streaks: [],
    badges: [
      { id: 'first-read', name: 'READ ONE', description: 'Finished one formula page.' },
      { id: 'first-run', name: 'CODE RAN', description: 'Executed your first NumPy block.' },
      {
        id: 'first-mastery',
        name: 'FIRST BLOOD',
        description: 'Passed your first server-graded check.',
      },
    ],
    user_badges: [],
    formula_votes: [],
  }

  const conflictKeysByTable = {
    profiles: ['id'],
    progress: ['user_id', 'formula_id'],
    events: ['user_id', 'client_event_id'],
    streaks: ['user_id'],
    user_badges: ['user_id', 'badge_id'],
    formula_votes: ['user_id', 'topic'],
  }

  const server = http.createServer(async (req, res) => {
    if (req.method === 'OPTIONS') {
      sendJson(res, 204, undefined)
      return
    }

    const url = new URL(req.url || '/', 'http://127.0.0.1')
    const pathname = url.pathname

    try {
      // ── Auth endpoints ───────────────────────────────────────────────────
      if (pathname === '/auth/v1/signup' && req.method === 'POST') {
        const body = await readJsonBody(req)
        const id = crypto.randomUUID()
        const sessionId = crypto.randomUUID()
        const nowIso = new Date().toISOString()
        const isAnon = !body.email
        const user = {
          id,
          aud: 'authenticated',
          role: 'authenticated',
          email: body.email ?? '',
          is_anonymous: isAnon,
          app_metadata: { provider: isAnon ? 'anonymous' : 'email', providers: [] },
          user_metadata: body.data ?? {},
          created_at: nowIso,
          updated_at: nowIso,
          sessionId,
        }
        users.set(id, user)
        tables.profiles.push({
          id,
          display_name: null,
          public_slug: null,
          is_public: false,
          leaderboard_opt_in: false,
          timezone: 'Asia/Kolkata',
          created_at: nowIso,
        })
        tables.streaks.push({
          user_id: id,
          current: 0,
          longest: 0,
          last_active_date: null,
          freezes_available: 1,
          freeze_refilled_on: null,
        })

        const access_token = makeJwt(user)
        sendJson(res, 200, {
          access_token,
          token_type: 'bearer',
          expires_in: 3600,
          expires_at: Math.floor(Date.now() / 1000) + 3600,
          refresh_token: `refresh-${id}`,
          user,
        })
        return
      }

      if (pathname === '/auth/v1/user' && req.method === 'GET') {
        const userId = decodeJwtSub(req.headers.authorization)
        const user = userId ? users.get(userId) : null
        if (!user) {
          sendJson(res, 401, { message: 'User from sub claim in JWT does not exist' })
          return
        }
        sendJson(res, 200, user)
        return
      }

      if (pathname === '/auth/v1/logout' && req.method === 'POST') {
        sendJson(res, 204, undefined)
        return
      }

      if (pathname.startsWith('/auth/v1/admin/users/') && req.method === 'GET') {
        const targetId = pathname.split('/').pop()
        const user = targetId ? users.get(targetId) : null
        if (!user) {
          sendJson(res, 404, { message: 'User not found' })
          return
        }
        sendJson(res, 200, user)
        return
      }

      if (pathname.startsWith('/auth/v1/admin/users/') && req.method === 'DELETE') {
        const targetId = pathname.split('/').pop()
        if (!targetId || !users.has(targetId)) {
          sendJson(res, 404, { message: 'User not found' })
          return
        }
        users.delete(targetId)
        tables.profiles = tables.profiles.filter((r) => r.id !== targetId)
        tables.progress = tables.progress.filter((r) => r.user_id !== targetId)
        tables.events = tables.events.filter((r) => r.user_id !== targetId)
        tables.quiz_attempts = tables.quiz_attempts.filter((r) => r.user_id !== targetId)
        tables.streaks = tables.streaks.filter((r) => r.user_id !== targetId)
        tables.user_badges = tables.user_badges.filter((r) => r.user_id !== targetId)
        tables.formula_votes = tables.formula_votes.filter((r) => r.user_id !== targetId)
        sendJson(res, 200, { user: null })
        return
      }

      // ── PostgREST table endpoints ────────────────────────────────────────
      if (pathname.startsWith('/rest/v1/')) {
        const tableName = pathname.slice('/rest/v1/'.length)
        const rows = tables[tableName]
        if (!rows) {
          sendJson(res, 404, { message: `Unknown table ${tableName}` })
          return
        }

        const prefer = String(req.headers.prefer || '')
        const accept = String(req.headers.accept || '')
        const wantsObject = accept.includes('application/vnd.pgrst.object+json')
        const wantsCount = prefer.includes('count=exact')
        const wantsReturnRep = prefer.includes('return=representation')

        if (req.method === 'GET' || req.method === 'HEAD') {
          let filtered = rows.filter((r) => matchesFilters(r, url.searchParams))
          filtered = sortRows(filtered, url.searchParams.get('order'))
          const total = filtered.length
          const limit = Number(url.searchParams.get('limit'))
          if (Number.isFinite(limit) && limit > 0) {
            filtered = filtered.slice(0, limit)
          }

          const headers = wantsCount
            ? { 'Content-Range': total > 0 ? `0-${filtered.length - 1}/${total}` : '*/0' }
            : {}

          if (req.method === 'HEAD') {
            res.writeHead(200, headers)
            res.end()
            return
          }

          if (wantsObject) {
            if (filtered.length === 0) {
              sendJson(
                res,
                406,
                { code: 'PGRST116', message: 'The result contains 0 rows' },
                headers
              )
              return
            }
            sendJson(res, 200, filtered[0], headers)
            return
          }

          sendJson(res, 200, filtered, headers)
          return
        }

        if (req.method === 'POST') {
          const body = await readJsonBody(req)
          const items = Array.isArray(body) ? body : [body]
          const onConflictParam = url.searchParams.get('on_conflict')
          const conflictCols = onConflictParam
            ? onConflictParam.split(',').map((s) => s.trim())
            : conflictKeysByTable[tableName] || ['id']
          const ignoreDuplicates = prefer.includes('resolution=ignore-duplicates')
          const mergeDuplicates = prefer.includes('resolution=merge-duplicates')

          const insertedOrUpdated = []
          for (const item of items) {
            const existingIdx =
              ignoreDuplicates || mergeDuplicates
                ? rows.findIndex((r) => conflictCols.every((c) => r[c] === item[c]))
                : -1

            if (existingIdx !== -1) {
              if (mergeDuplicates) {
                rows[existingIdx] = { ...rows[existingIdx], ...item }
                insertedOrUpdated.push(rows[existingIdx])
              }
            } else {
              const nextRow = {
                ...(tableName === 'events' || tableName === 'quiz_attempts'
                  ? { id: rows.length + 1 }
                  : {}),
                created_at: item.created_at ?? new Date().toISOString(),
                ...item,
              }
              rows.push(nextRow)
              insertedOrUpdated.push(nextRow)
            }
          }

          if (wantsObject) {
            sendJson(res, 201, insertedOrUpdated[0] ?? null)
            return
          }
          sendJson(res, 201, wantsReturnRep ? insertedOrUpdated : [])
          return
        }

        if (req.method === 'PATCH') {
          const body = await readJsonBody(req)
          const updated = []
          for (let i = 0; i < rows.length; i++) {
            if (matchesFilters(rows[i], url.searchParams)) {
              rows[i] = { ...rows[i], ...body }
              updated.push(rows[i])
            }
          }
          if (wantsObject) {
            sendJson(res, 200, updated[0] ?? null)
            return
          }
          sendJson(res, 200, wantsReturnRep ? updated : [])
          return
        }
      }

      sendJson(res, 404, { message: `Unhandled mock Supabase route: ${req.method} ${pathname}` })
    } catch (err) {
      sendJson(res, 500, { message: err instanceof Error ? err.message : 'Mock server error' })
    }
  })

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  const address = server.address()
  const port = typeof address === 'object' && address ? address.port : 0

  return {
    url: `http://127.0.0.1:${port}`,
    getState: () => ({
      userCount: users.size,
      profiles: tables.profiles.length,
      progress: tables.progress,
      events: tables.events,
      quizAttempts: tables.quiz_attempts,
      streaks: tables.streaks,
      userBadges: tables.user_badges,
    }),
    close: () =>
      new Promise((resolve) => {
        server.closeAllConnections?.()
        server.close(resolve)
      }),
  }
}
