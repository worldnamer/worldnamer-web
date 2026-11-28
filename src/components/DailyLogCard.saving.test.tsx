import { QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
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

it('saves an answer on blur, sending only that answer', async () => {
  const bodies: unknown[] = []
  server.use(...dailyLogsHandlers())
  server.use(
    http.patch(`${API_BASE}/daily_logs/2026-11-28`, async ({ request }) => {
      bodies.push(await request.json())
      return HttpResponse.json({
        daily_log: {
          date: '2026-11-28',
          yesterday: 'Shipped it.',
          excited_about: '',
          plans: '',
          struggling_with: '',
        },
      })
    }),
  )
  renderCard()

  const user = userEvent.setup()
  const box = await screen.findByRole('textbox', { name: 'Yesterday, I...' })
  await user.type(box, 'Shipped it.')
  expect(bodies).toEqual([])

  await user.tab()
  await waitFor(() => expect(bodies).toEqual([{ daily_log: { yesterday: 'Shipped it.' } }]))
})

it('sends nothing on blur when the answer is unchanged', async () => {
  const patches: unknown[] = []
  server.use(...dailyLogsHandlers({ '2026-11-28': { plans: 'Write the spec.' } }))
  server.use(
    http.patch(`${API_BASE}/daily_logs/2026-11-28`, async ({ request }) => {
      patches.push(await request.json())
      return HttpResponse.json({
        daily_log: {
          date: '2026-11-28',
          yesterday: '',
          excited_about: '',
          plans: 'Write the spec. Then ship.',
          struggling_with: '',
        },
      })
    }),
  )
  renderCard()

  const user = userEvent.setup()
  const box = await screen.findByRole('textbox', { name: 'Some things I plan to accomplish today are...' })

  await user.click(box)
  await user.tab()
  expect(patches).toEqual([])

  await user.click(box)
  await user.keyboard('x{Backspace}')
  await user.tab()
  expect(patches).toEqual([])

  await user.click(box)
  await user.keyboard('{End} Then ship.')
  await user.tab()
  await waitFor(() => expect(patches).toHaveLength(1))

  await user.click(box)
  await user.tab()
  expect(patches).toHaveLength(1)
})

it('keeps the typed text and shows an error when a save fails', async () => {
  const patches: unknown[] = []
  server.use(...dailyLogsHandlers())
  server.use(
    http.patch(`${API_BASE}/daily_logs/2026-11-28`, () =>
      HttpResponse.json(errorBody('internal_error', 'Boom.'), { status: 500 }),
    ),
  )
  renderCard()

  const user = userEvent.setup()
  const box = await screen.findByRole('textbox', { name: 'Yesterday, I...' })
  await user.type(box, 'Shipped it.')
  await user.tab()

  expect(await screen.findByRole('alert')).toHaveTextContent("Couldn't save your answer. Try again.")
  expect((box as HTMLTextAreaElement).value).toBe('Shipped it.')

  server.use(
    http.patch(`${API_BASE}/daily_logs/2026-11-28`, () =>
      HttpResponse.json(
        errorBody('validation_failed', 'Yesterday is too long (maximum is 10000 characters).'),
        { status: 422 },
      ),
    ),
  )
  await user.click(box)
  await user.keyboard('!')
  await user.tab()

  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Yesterday is too long (maximum is 10000 characters).',
  )

  server.use(
    http.patch(`${API_BASE}/daily_logs/2026-11-28`, async ({ request }) => {
      patches.push(await request.json())
      return HttpResponse.json({
        daily_log: {
          date: '2026-11-28',
          yesterday: 'Shipped it.!',
          excited_about: '',
          plans: '',
          struggling_with: '',
        },
      })
    }),
  )
  await user.click(box)
  await user.tab()

  await waitFor(() => expect(patches).toEqual([{ daily_log: { yesterday: 'Shipped it.!' } }]))
  await waitFor(() => expect(screen.queryByRole('alert')).toBeNull())
})

it('shows the saved answer again after a reload', async () => {
  server.use(...dailyLogsHandlers())
  const { unmount } = renderCard()

  const user = userEvent.setup()
  const box = await screen.findByRole('textbox', { name: "One thing I'm excited about right now is..." })
  await user.type(box, 'Excited about the card.')
  await user.tab()

  await waitFor(() =>
    expect(queryClient.getQueryData(['daily_logs', '2026-11-28'])).toMatchObject({
      excited_about: 'Excited about the card.',
    }),
  )

  unmount()
  queryClient.clear()
  renderCard()

  const reloaded = await screen.findByRole('textbox', { name: "One thing I'm excited about right now is..." })
  expect(reloaded).toHaveValue('Excited about the card.')
})

it('saves an answer to the day it was typed on, not the day moved to', async () => {
  const patches: { date: string; body: unknown }[] = []
  server.use(...dailyLogsHandlers())
  server.use(
    http.patch(`${API_BASE}/daily_logs/:date`, async ({ request, params }) => {
      patches.push({ date: String(params.date), body: await request.json() })
      return HttpResponse.json({
        daily_log: {
          date: String(params.date),
          yesterday: 'Shipped it.',
          excited_about: '',
          plans: '',
          struggling_with: '',
        },
      })
    }),
  )
  renderCard()

  const user = userEvent.setup()
  const box = await screen.findByRole('textbox', { name: 'Yesterday, I...' })
  await user.type(box, 'Shipped it.')

  await user.click(screen.getByRole('button', { name: 'Previous day' }))
  await screen.findByText('Nov 27')

  await waitFor(() =>
    expect(patches).toEqual([{ date: '2026-11-28', body: { daily_log: { yesterday: 'Shipped it.' } } }]),
  )

  await waitFor(() =>
    expect((screen.getByRole('textbox', { name: 'Yesterday, I...' }) as HTMLTextAreaElement).value).toBe(''),
  )
})

it('keeps an answer typed on an earlier day after a reload, and opens on today after one', async () => {
  server.use(...dailyLogsHandlers())
  const { unmount } = renderCard()

  const user = userEvent.setup()
  await user.click(screen.getByRole('button', { name: 'Previous day' }))
  await screen.findByText('Nov 27')

  const box = await screen.findByRole('textbox', { name: 'Some things I plan to accomplish today are...' })
  await user.type(box, 'Earlier answer.')
  await user.tab()

  await waitFor(() =>
    expect(queryClient.getQueryData(['daily_logs', '2026-11-27'])).toMatchObject({ plans: 'Earlier answer.' }),
  )

  unmount()
  queryClient.clear()
  renderCard()

  expect(await screen.findByText('Nov 28')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Next day' })).toBeDisabled()

  await user.click(screen.getByRole('button', { name: 'Previous day' }))
  await screen.findByText('Nov 27')

  const reloaded = await screen.findByRole('textbox', { name: 'Some things I plan to accomplish today are...' })
  expect(reloaded).toHaveValue('Earlier answer.')
})
