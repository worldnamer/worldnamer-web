import { http, HttpResponse } from 'msw'
import { beforeEach, expect, it } from 'vitest'
import { clearAccessToken, setAccessToken } from '@/auth/tokenStore'
import { API_BASE, errorBody, REFRESH_TOKEN } from '@/mocks/handlers'
import { server } from '@/mocks/server'
import { ApiError } from './client'
import { getDailyLog, updateDailyLog } from './dailyLogs'

beforeEach(() => {
  clearAccessToken()
  setAccessToken(REFRESH_TOKEN)
})

it('getDailyLog resolves the answers from GET /daily_logs/:date', async () => {
  server.use(
    http.get(`${API_BASE}/daily_logs/2026-11-28`, () =>
      HttpResponse.json({
        daily_log: { date: '2026-11-28', yesterday: 'Shipped it.', excited_about: '', plans: '', struggling_with: '' },
      }),
    ),
  )
  await expect(getDailyLog('2026-11-28')).resolves.toEqual({
    date: '2026-11-28',
    yesterday: 'Shipped it.',
    excited_about: '',
    plans: '',
    struggling_with: '',
  })
})

it('updateDailyLog sends only the answers given and resolves the saved log', async () => {
  let recorded: unknown
  server.use(
    http.patch(`${API_BASE}/daily_logs/2026-11-28`, async ({ request }) => {
      recorded = await request.json()
      return HttpResponse.json({
        daily_log: { date: '2026-11-28', yesterday: '', excited_about: '', plans: 'Write the spec.', struggling_with: '' },
      })
    }),
  )
  await expect(updateDailyLog('2026-11-28', { plans: 'Write the spec.' })).resolves.toEqual({
    date: '2026-11-28',
    yesterday: '',
    excited_about: '',
    plans: 'Write the spec.',
    struggling_with: '',
  })
  expect(recorded).toEqual({ daily_log: { plans: 'Write the spec.' } })
})

it('updateDailyLog rejects with the server message on a 422', async () => {
  server.use(
    http.patch(
      `${API_BASE}/daily_logs/2026-11-28`,
      () =>
        HttpResponse.json(errorBody('validation_failed', 'Yesterday is too long (maximum is 10000 characters).'), {
          status: 422,
        }),
    ),
  )
  const failure = updateDailyLog('2026-11-28', { yesterday: 'x'.repeat(10001) })
  await expect(failure).rejects.toBeInstanceOf(ApiError)
  await expect(failure).rejects.toMatchObject({
    status: 422,
    code: 'validation_failed',
    serverMessage: 'Yesterday is too long (maximum is 10000 characters).',
  })
})
