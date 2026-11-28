import { http, HttpResponse } from 'msw'
import type { DailyLogField } from '@/api/dailyLogs'
import { API_BASE, errorBody, LOGIN_TOKEN, REFRESH_TOKEN } from '@/mocks/handlers'

// The Daily Log answers. dailyLogsHandlers(initial) keeps one in-memory map from date to answers that its handlers
// share. A date not in the map, and any answer not given, reads as "". Opt-in like the others:
// server.use(...dailyLogsHandlers({ '2026-11-28': { plans: 'Ship it' } })).
export type MockDailyLog = Partial<Record<DailyLogField, string>>

const unauthenticated = () => HttpResponse.json(errorBody('unauthenticated', 'Unauthenticated.'), { status: 401 })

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
    const answers = logs.get(date) ?? {}
    return HttpResponse.json({
      daily_log: {
        date,
        yesterday: answers.yesterday ?? '',
        excited_about: answers.excited_about ?? '',
        plans: answers.plans ?? '',
        struggling_with: answers.struggling_with ?? '',
      },
    })
  })

  return [show]
}
