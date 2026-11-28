import { http, HttpResponse } from 'msw'
import type { DailyLogField } from '@/api/dailyLogs'
import { API_BASE, errorBody, LOGIN_TOKEN, REFRESH_TOKEN } from '@/mocks/handlers'

// The Daily Log answers. dailyLogsHandlers(initial) keeps one in-memory map from date to answers that its handlers
// share. A date not in the map, and any answer not given, reads as "". Opt-in like the others:
// server.use(...dailyLogsHandlers({ '2026-11-28': { plans: 'Ship it' } })).
export type MockDailyLog = Partial<Record<DailyLogField, string>>

const unauthenticated = () => HttpResponse.json(errorBody('unauthenticated', 'Unauthenticated.'), { status: 401 })

// The full log the API answers with: every answer, with "" for any not given.
function fullLog(date: string, answers: MockDailyLog) {
  return {
    date,
    yesterday: answers.yesterday ?? '',
    excited_about: answers.excited_about ?? '',
    plans: answers.plans ?? '',
    struggling_with: answers.struggling_with ?? '',
  }
}

// True for the two tokens the session handlers hand out.
function hasMockToken(request: Request) {
  const auth = request.headers.get('Authorization')
  return auth === `Bearer ${REFRESH_TOKEN}` || auth === `Bearer ${LOGIN_TOKEN}`
}

export function dailyLogsHandlers(initial: Record<string, MockDailyLog> = {}) {
  const logs = new Map<string, MockDailyLog>(Object.entries(initial))

  const show = http.get(`${API_BASE}/daily_logs/:date`, ({ request, params }) => {
    if (!hasMockToken(request)) return unauthenticated()
    const date = String(params.date)
    return HttpResponse.json({ daily_log: fullLog(date, logs.get(date) ?? {}) })
  })

  // Changes only the answers sent; the others keep what they had.
  const update = http.patch(`${API_BASE}/daily_logs/:date`, async ({ request, params }) => {
    if (!hasMockToken(request)) return unauthenticated()
    const body = (await request.json().catch(() => null)) as { daily_log?: MockDailyLog } | null
    if (!body?.daily_log) {
      return HttpResponse.json(errorBody('bad_request', 'Request body is malformed.'), { status: 400 })
    }
    const date = String(params.date)
    const answers = { ...(logs.get(date) ?? {}), ...body.daily_log }
    logs.set(date, answers)
    return HttpResponse.json({ daily_log: fullLog(date, answers) })
  })

  return [show, update]
}
