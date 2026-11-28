import { QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { clearAccessToken, setAccessToken } from '@/auth/tokenStore'
import { doneLogHandlers } from '@/mocks/doneLogHandlers'
import { queryClient } from '@/lib/queryClient'
import { API_BASE, REFRESH_TOKEN } from '@/mocks/handlers'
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

it('a line added on an earlier day is still there after a reload, when the card returns to that day', async () => {
  server.use(...doneLogHandlers({}))
  const user = userEvent.setup()
  const { unmount } = renderCard()

  const region = screen.getByRole('region', { name: 'Done Log' })
  await user.click(within(region).getByRole('button', { name: 'Previous day' }))
  await screen.findByText('Nov 27')

  await user.click(within(region).getByRole('button', { name: 'Add done log line' }))
  await user.type(screen.getByRole('textbox', { name: 'New done log line' }), 'Filed on the 27th{Enter}')
  await screen.findByRole('button', { name: 'Edit Filed on the 27th' })
  unmount()

  queryClient.clear()
  renderCard()

  const again = screen.getByRole('region', { name: 'Done Log' })
  await user.click(within(again).getByRole('button', { name: 'Previous day' }))
  expect(await screen.findByRole('button', { name: 'Edit Filed on the 27th' })).toBeDefined()
})

it('the card opens on today, and a reload returns to today after the card moved back', async () => {
  server.use(...doneLogHandlers({}))
  const user = userEvent.setup()
  const { unmount } = renderCard()

  const region = screen.getByRole('region', { name: 'Done Log' })
  await user.click(within(region).getByRole('button', { name: 'Previous day' }))
  await screen.findByText('Nov 27')
  unmount()

  queryClient.clear()
  renderCard()

  const again = screen.getByRole('region', { name: 'Done Log' })
  expect(within(again).getByRole('button', { name: 'Choose a day, Nov 28' })).toBeDefined()
  expect(within(again).getByRole('button', { name: 'Next day' }).hasAttribute('disabled')).toBe(true)
})

it('Previous day moves back a day each click, and Next day moves forward and is disabled on today', async () => {
  server.use(...doneLogHandlers({}))
  const user = userEvent.setup()
  renderCard()

  const region = screen.getByRole('region', { name: 'Done Log' })
  for (let i = 0; i < 3; i++) {
    await user.click(within(region).getByRole('button', { name: 'Previous day' }))
  }
  expect(await screen.findByText('Nov 25')).toBeDefined()
  expect(within(region).getByRole('button', { name: 'Previous day' }).hasAttribute('disabled')).toBe(false)

  for (let i = 0; i < 3; i++) {
    await user.click(within(region).getByRole('button', { name: 'Next day' }))
  }
  expect(await screen.findByText('Nov 28')).toBeDefined()
  expect(within(region).getByRole('button', { name: 'Next day' }).hasAttribute('disabled')).toBe(true)
})

it('the picker disables every day after today', async () => {
  server.use(...doneLogHandlers({}))
  const user = userEvent.setup()
  renderCard()

  await user.click(screen.getByRole('button', { name: 'Choose a day, Nov 28' }))
  expect(
    screen.getByRole('button', { name: /^(Today, )?Sunday, November 29th, 2026/ }).hasAttribute('disabled'),
  ).toBe(true)
})

it('picking a day moves the card there and shows that day\'s lines', async () => {
  server.use(...doneLogHandlers({ '2026-11-26': ['Picked day line'] }))
  const user = userEvent.setup()
  renderCard()

  await user.click(screen.getByRole('button', { name: 'Choose a day, Nov 28' }))
  await user.click(screen.getByRole('button', { name: /^(Today, )?Thursday, November 26th, 2026/ }))

  await waitFor(() => expect(screen.getByText('Nov 26')).toBeTruthy())
  expect(await screen.findByRole('button', { name: 'Edit Picked day line' })).toBeTruthy()
})

it('a past day shows only its own lines, and its lines can be edited and deleted', async () => {
  server.use(...doneLogHandlers({ '2026-11-27': ['Earlier line'], '2026-11-28': ['Today line'] }))
  const user = userEvent.setup()
  renderCard()

  const region = screen.getByRole('region', { name: 'Done Log' })
  await user.click(within(region).getByRole('button', { name: 'Previous day' }))
  expect(await screen.findByRole('button', { name: 'Edit Earlier line' })).toBeDefined()
  expect(screen.queryByRole('button', { name: 'Edit Today line' })).toBeNull()

  await user.click(screen.getByRole('button', { name: 'Edit Earlier line' }))
  const box = screen.getByRole('textbox')
  await user.clear(box)
  await user.type(box, 'Earlier edited{Enter}')
  expect(await screen.findByRole('button', { name: 'Edit Earlier edited' })).toBeDefined()

  await user.click(screen.getByRole('button', { name: 'Delete Earlier edited' }))
  await user.click(screen.getByRole('button', { name: 'Delete' }))
  await waitFor(() => expect(screen.queryByRole('button', { name: 'Edit Earlier edited' })).toBeNull())
})

it('a line typed on today is saved to today when the card moves back a day before Enter', async () => {
  server.use(...doneLogHandlers({}))
  const user = userEvent.setup()
  renderCard()

  const region = screen.getByRole('region', { name: 'Done Log' })
  await user.click(await within(region).findByRole('button', { name: 'Add done log line' }))
  await user.type(screen.getByRole('textbox', { name: 'New done log line' }), 'Typed first')
  await user.click(within(region).getByRole('button', { name: 'Previous day' }))
  await screen.findByText('Nov 27')
  expect(screen.queryByRole('button', { name: 'Edit Typed first' })).toBeNull()

  await user.click(within(region).getByRole('button', { name: 'Next day' }))
  expect(await screen.findByRole('button', { name: 'Edit Typed first' })).toBeDefined()
})

it('a line still saving when the card moves back a day is written to the day it was typed on', async () => {
  let release!: () => void
  const gate = new Promise<void>((resolve) => {
    release = resolve
  })
  // Holds the save until the test releases it, so the card can move on while the line is still in flight.
  const save = http.post(`${API_BASE}/done_log_entries`, async () => {
    await gate
    return HttpResponse.json({ done_log_entry: { id: 7, text: 'Late' } }, { status: 201 })
  })
  server.use(save, ...doneLogHandlers({}))
  const user = userEvent.setup()
  renderCard()

  const region = screen.getByRole('region', { name: 'Done Log' })
  await user.click(await within(region).findByRole('button', { name: 'Add done log line' }))
  await user.type(screen.getByRole('textbox', { name: 'New done log line' }), 'Late{Enter}')
  await user.click(within(region).getByRole('button', { name: 'Previous day' }))
  release()
  await screen.findByText('Nov 27')

  await user.click(within(region).getByRole('button', { name: 'Next day' }))
  expect(await screen.findByRole('button', { name: 'Edit Late' })).toBeDefined()
})
