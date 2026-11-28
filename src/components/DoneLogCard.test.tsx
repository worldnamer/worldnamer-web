import { QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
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

it('a line added with the plus row is still there after a reload, at the bottom', async () => {
  server.use(...doneLogHandlers({ '2026-11-28': ['First'] }))
  const user = userEvent.setup()
  const { unmount } = renderCard()
  await screen.findByRole('button', { name: 'Edit First' })

  await user.click(screen.getByRole('button', { name: 'Add done log line' }))
  await user.type(screen.getByRole('textbox', { name: 'New done log line' }), 'Second{Enter}')
  await screen.findByRole('button', { name: 'Edit Second' })
  unmount()

  queryClient.clear()
  renderCard()

  const list = await screen.findByRole('list', { name: 'Done Log lines' })
  await waitFor(() =>
    expect(within(list).getAllByRole('button', { name: /^Edit / }).map((b) => b.getAttribute('aria-label'))).toEqual([
      'Edit First',
      'Edit Second',
    ]),
  )
})

it('a blank new line sends no request, with Enter or when the box is left', async () => {
  let posts = 0
  server.use(
    http.post(`${API_BASE}/done_log_entries`, () => {
      posts += 1
      return HttpResponse.json(errorBody('internal_error', 'Boom.'), { status: 500 })
    }),
    ...doneLogHandlers({}),
  )
  const user = userEvent.setup()
  renderCard()

  await user.click(await screen.findByRole('button', { name: 'Add done log line' }))
  await user.type(screen.getByRole('textbox', { name: 'New done log line' }), '{Enter}')
  await screen.findByRole('button', { name: 'Add done log line' })

  await user.click(screen.getByRole('button', { name: 'Add done log line' }))
  await user.type(screen.getByRole('textbox', { name: 'New done log line' }), '   ')
  await user.click(screen.getByRole('heading', { name: 'Done Log' }))
  await screen.findByRole('button', { name: 'Add done log line' })

  expect(posts).toBe(0)
})

it("a line the server refuses keeps its text and shows the server's message", async () => {
  server.use(...doneLogHandlers({ '2026-11-28': [] }))
  const user = userEvent.setup()
  renderCard()

  await user.click(await screen.findByRole('button', { name: 'Add done log line' }))
  await user.type(screen.getByRole('textbox', { name: 'New done log line' }), `${'a'.repeat(201)}{Enter}`)

  const alert = await screen.findByRole('alert')
  expect(alert.textContent).toBe('Text is too long (maximum is 200 characters).')
  expect((screen.getByRole('textbox', { name: 'New done log line' }) as HTMLInputElement).value).toBe(
    'a'.repeat(201),
  )
})

it('a failed add shows the generic line, and leaving the box does not send it again', async () => {
  let posts = 0
  server.use(
    http.post(`${API_BASE}/done_log_entries`, () => {
      posts += 1
      return HttpResponse.json(errorBody('internal_error', 'Boom.'), { status: 500 })
    }),
    ...doneLogHandlers({ '2026-11-28': [] }),
  )
  const user = userEvent.setup()
  renderCard()

  await user.click(await screen.findByRole('button', { name: 'Add done log line' }))
  await user.type(screen.getByRole('textbox', { name: 'New done log line' }), 'Lost{Enter}')

  const alert = await screen.findByRole('alert')
  expect(alert.textContent).toBe("Couldn't add the line. Try again.")

  await user.click(screen.getByRole('heading', { name: 'Done Log' }))

  expect((screen.getByRole('textbox', { name: 'New done log line' }) as HTMLInputElement).value).toBe('Lost')
  expect(posts).toBe(1)
})

it('a line saved with Enter and then left sends one POST', async () => {
  let posts = 0
  server.use(
    http.post(`${API_BASE}/done_log_entries`, async () => {
      posts += 1
      await new Promise((resolve) => setTimeout(resolve, 20))
      return HttpResponse.json({ done_log_entry: { id: 9, text: 'Once' } }, { status: 201 })
    }),
    ...doneLogHandlers({ '2026-11-28': [] }),
  )
  const user = userEvent.setup()
  renderCard()

  await user.click(await screen.findByRole('button', { name: 'Add done log line' }))
  await user.type(screen.getByRole('textbox', { name: 'New done log line' }), 'Once{Enter}')
  await user.click(screen.getByRole('heading', { name: 'Done Log' }))
  await screen.findByRole('button', { name: 'Edit Once' })

  expect(posts).toBe(1)
})
