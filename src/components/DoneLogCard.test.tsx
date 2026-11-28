import { QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { clearAccessToken, setAccessToken } from '@/auth/tokenStore'
import { doneLogHandlers } from '@/mocks/doneLogHandlers'
import { queryClient } from '@/lib/queryClient'
import { API_BASE, errorBody, REFRESH_TOKEN } from '@/mocks/handlers'
import { server } from '@/mocks/server'
import { DoneLogCard } from './DoneLogCard'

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
      <DoneLogCard />
    </QueryClientProvider>,
  )
}

it("shows the Done Log heading and today's short date", () => {
  server.use(...doneLogHandlers({}))
  renderCard()

  expect(screen.getByRole('region', { name: 'Done Log' })).toBeDefined()
  expect(screen.getByRole('heading', { name: 'Done Log' })).toBeDefined()
  expect(screen.getByText('Nov 28')).toBeDefined()
})

it("shows a day's lines oldest first after a reload", async () => {
  server.use(...doneLogHandlers({ '2026-11-28': ['First', 'Second', 'Third'] }))
  const { unmount } = renderCard()
  await screen.findByRole('list', { name: 'Done Log lines' })
  unmount()

  queryClient.clear()
  renderCard()

  const list = await screen.findByRole('list', { name: 'Done Log lines' })
  await waitFor(() =>
    expect(within(list).getAllByRole('button', { name: /^Edit / }).map((b) => b.textContent)).toEqual([
      'First',
      'Second',
      'Third',
    ]),
  )
})

it("shows an alert when the day's lines cannot be loaded", async () => {
  server.use(
    http.get(`${API_BASE}/done_log_entries`, () =>
      HttpResponse.json(errorBody('internal_error', 'Boom.'), { status: 500 }),
    ),
  )
  renderCard()

  const alert = await screen.findByRole('alert')
  expect(alert.textContent).toBe("Couldn't load the done log. Try reloading the page.")
  expect(screen.queryByRole('list', { name: 'Done Log lines' })).toBeNull()
})
