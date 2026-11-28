import { QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { clearAccessToken, setAccessToken } from '@/auth/tokenStore'
import { queryClient } from '@/lib/queryClient'
import { API_BASE, errorBody, REFRESH_TOKEN } from '@/mocks/handlers'
import { dailyLogsHandlers } from '@/mocks/dailyLogsHandlers'
import { server } from '@/mocks/server'
import { DailyLogCard } from './DailyLogCard'

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 10, 28, 9, 0))
  queryClient.clear()
  clearAccessToken()
  setAccessToken(REFRESH_TOKEN)
})

afterEach(() => {
  vi.useRealTimers()
})

function renderCard() {
  return render(
    <QueryClientProvider client={queryClient}>
      <DailyLogCard />
    </QueryClientProvider>,
  )
}

it('shows the Daily Log heading and the current date', () => {
  server.use(...dailyLogsHandlers())
  renderCard()

  expect(screen.getByRole('region', { name: 'Daily Log' })).toBeTruthy()
  expect(screen.getByRole('heading', { name: 'Daily Log' })).toBeTruthy()
  expect(screen.getByText('Saturday, November 28, 2026')).toBeTruthy()
})

it('shows the four prompts in order with the saved answers', async () => {
  server.use(...dailyLogsHandlers({ '2026-11-28': { yesterday: 'Shipped it.', struggling_with: 'Sleep.' } }))
  renderCard()

  const labels = [
    'Yesterday, I...',
    "One thing I'm excited about right now is...",
    'Some things I plan to accomplish today are...',
    "One thing I'm struggling with today is...",
  ]
  const boxes = await screen.findAllByRole('textbox')
  expect(boxes).toHaveLength(4)
  labels.forEach((label, i) => expect(boxes[i]).toBe(screen.getByRole('textbox', { name: label })))
  expect(boxes.map((box) => (box as HTMLTextAreaElement).value)).toEqual(['Shipped it.', '', '', 'Sleep.'])
})

it('shows an error when the daily log cannot be loaded', async () => {
  server.use(
    http.get(`${API_BASE}/daily_logs/:date`, () =>
      HttpResponse.json(errorBody('internal_error', 'Boom.'), { status: 500 }),
    ),
  )
  renderCard()

  expect(await screen.findByRole('alert')).toBeTruthy()
  expect(screen.getByRole('alert').textContent).toBe("Couldn't load the daily log. Try reloading the page.")
  expect(screen.queryByRole('textbox')).toBeNull()
})
