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

it('an edited line shows its new text after a reload, in the same place', async () => {
  server.use(...doneLogHandlers({ '2026-11-28': ['Reviewed PR', 'Other'] }))
  const user = userEvent.setup()
  const { unmount } = renderCard()

  await user.click(await screen.findByRole('button', { name: 'Edit Reviewed PR' }))
  const box = screen.getByRole('textbox', { name: 'Done log line' })
  await user.clear(box)
  await user.type(box, 'Reviewed the spec{Enter}')
  await screen.findByRole('button', { name: 'Edit Reviewed the spec' })
  unmount()

  queryClient.clear()
  renderCard()

  const list = await screen.findByRole('list', { name: 'Done Log lines' })
  await waitFor(() =>
    expect(within(list).getAllByRole('button', { name: /^Edit / }).map((b) => b.getAttribute('aria-label'))).toEqual([
      'Edit Reviewed the spec',
      'Edit Other',
    ]),
  )
})

it('Escape restores the saved text, and a save with unchanged or blank text sends nothing', async () => {
  let patches = 0
  server.use(
    http.patch(`${API_BASE}/done_log_entries/:id`, () => {
      patches += 1
      return HttpResponse.json(errorBody('internal_error', 'Boom.'), { status: 500 })
    }),
    ...doneLogHandlers({ '2026-11-28': ['First'] }),
  )
  const user = userEvent.setup()
  renderCard()

  await user.click(await screen.findByRole('button', { name: 'Edit First' }))
  await user.type(await screen.findByRole('textbox', { name: 'Done log line' }), 'xyz')
  await user.keyboard('{Escape}')
  const afterEscape = await screen.findByRole('button', { name: 'Edit First' })
  expect(afterEscape.textContent).toBe('First')

  await user.click(afterEscape)
  await screen.findByRole('textbox', { name: 'Done log line' })
  await user.keyboard('{Enter}')
  await screen.findByRole('button', { name: 'Edit First' })

  await user.click(screen.getByRole('button', { name: 'Edit First' }))
  const box = await screen.findByRole('textbox', { name: 'Done log line' })
  await user.clear(box)
  await user.type(box, '{Enter}')
  const afterBlank = await screen.findByRole('button', { name: 'Edit First' })
  expect(afterBlank.textContent).toBe('First')

  expect(patches).toBe(0)
})

it('a refused edit shows the server\'s message and keeps the typed text, and a failed save shows the generic line', async () => {
  server.use(...doneLogHandlers({ '2026-11-28': ['First'] }))
  const user = userEvent.setup()
  renderCard()

  await user.click(await screen.findByRole('button', { name: 'Edit First' }))
  const box = await screen.findByRole('textbox', { name: 'Done log line' })
  await user.clear(box)
  await user.type(box, `${'a'.repeat(201)}{Enter}`)

  const refused = await screen.findByRole('alert')
  expect(refused.textContent).toBe('Text is too long (maximum is 200 characters).')
  expect((screen.getByRole('textbox', { name: 'Done log line' }) as HTMLInputElement).value).toBe('a'.repeat(201))

  server.use(
    http.patch(`${API_BASE}/done_log_entries/:id`, () =>
      HttpResponse.json(errorBody('internal_error', 'Boom.'), { status: 500 }),
    ),
  )
  const retry = screen.getByRole('textbox', { name: 'Done log line' })
  await user.clear(retry)
  await user.type(retry, 'Bread{Enter}')

  const failed = await screen.findByRole('alert')
  expect(failed.textContent).toBe("Couldn't save the line. Try again.")
  expect((screen.getByRole('textbox', { name: 'Done log line' }) as HTMLInputElement).value).toBe('Bread')
})

it('an edit answered 404 shows no error and fetches the day again', async () => {
  let gets = 0
  server.use(
    http.get(`${API_BASE}/done_log_entries`, () => {
      gets += 1
      return HttpResponse.json({ done_log_entries: [{ id: 1, text: 'First' }] })
    }),
    http.patch(`${API_BASE}/done_log_entries/:id`, () =>
      HttpResponse.json(errorBody('not_found', 'Not found.'), { status: 404 }),
    ),
  )
  const user = userEvent.setup()
  renderCard()

  await user.click(await screen.findByRole('button', { name: 'Edit First' }))
  const box = await screen.findByRole('textbox', { name: 'Done log line' })
  await user.clear(box)
  await user.type(box, 'Changed{Enter}')

  await waitFor(() => expect(gets).toBe(2))
  expect(screen.queryByRole('alert')).toBeNull()
})

it('a confirmed delete removes the line, and it stays removed after a reload', async () => {
  server.use(...doneLogHandlers({ '2026-11-28': ['Keep', 'Reviewed PR', 'Also keep'] }))
  const user = userEvent.setup()
  const { unmount } = renderCard()

  await user.click(await screen.findByRole('button', { name: 'Delete Reviewed PR' }))
  expect(await screen.findByRole('alertdialog', { name: "Delete 'Reviewed PR'?" })).toBeDefined()
  await user.click(screen.getByRole('button', { name: 'Delete' }))
  await waitFor(() => expect(screen.queryByRole('button', { name: 'Edit Reviewed PR' })).toBeNull())
  unmount()

  queryClient.clear()
  renderCard()

  const list = await screen.findByRole('list', { name: 'Done Log lines' })
  await waitFor(() =>
    expect(within(list).getAllByRole('button', { name: /^Edit / }).map((b) => b.getAttribute('aria-label'))).toEqual([
      'Edit Keep',
      'Edit Also keep',
    ]),
  )
})

it("each line's delete icon carries the hover-reveal classes inside a group row", async () => {
  server.use(...doneLogHandlers({ '2026-11-28': ['Keep'] }))
  renderCard()

  const button = await screen.findByRole('button', { name: 'Delete Keep' })
  expect(button).toHaveClass('can-hover:opacity-0', 'group-hover:opacity-100', 'group-focus-within:opacity-100', 'focus-visible:opacity-100')
  expect(button.closest('li')).toHaveClass('group')
})

it('cancelling the confirm keeps the line and returns focus to its delete icon', async () => {
  server.use(...doneLogHandlers({ '2026-11-28': ['Keep'] }))
  const user = userEvent.setup()
  renderCard()

  await user.click(await screen.findByRole('button', { name: 'Delete Keep' }))
  await user.click(await screen.findByRole('button', { name: 'Cancel' }))

  expect(await screen.findByRole('button', { name: 'Edit Keep' })).toBeDefined()
  await waitFor(() => expect(screen.getByRole('button', { name: 'Delete Keep' })).toHaveFocus())
})

it('a failed delete keeps the line, re-enables its icon and shows the message', async () => {
  server.use(
    http.delete(`${API_BASE}/done_log_entries/:id`, () =>
      HttpResponse.json(errorBody('internal_error', 'Boom.'), { status: 500 }),
    ),
    ...doneLogHandlers({ '2026-11-28': ['Keep'] }),
  )
  const user = userEvent.setup()
  renderCard()

  await user.click(await screen.findByRole('button', { name: 'Delete Keep' }))
  await user.click(await screen.findByRole('button', { name: 'Delete' }))

  const alert = await screen.findByRole('alert')
  expect(alert.textContent).toBe("Couldn't delete 'Keep'. Try again.")
  expect(screen.getByRole('button', { name: 'Edit Keep' })).toBeDefined()
  expect(await screen.findByRole('button', { name: 'Delete Keep' })).toBeEnabled()
})

it('a delete answered 404 removes the line with no error and fetches the day again', async () => {
  let gone = false
  let gets = 0
  server.use(
    http.get(`${API_BASE}/done_log_entries`, () => {
      gets += 1
      return HttpResponse.json({ done_log_entries: gone ? [] : [{ id: 1, text: 'Keep' }] })
    }),
    http.delete(`${API_BASE}/done_log_entries/:id`, () => {
      gone = true
      return HttpResponse.json(errorBody('not_found', 'Not found.'), { status: 404 })
    }),
  )
  const user = userEvent.setup()
  renderCard()

  await user.click(await screen.findByRole('button', { name: 'Delete Keep' }))
  await user.click(await screen.findByRole('button', { name: 'Delete' }))

  await waitFor(() => expect(screen.queryByRole('button', { name: 'Edit Keep' })).toBeNull())
  await waitFor(() => expect(gets).toBe(2))
  expect(screen.queryByRole('alert')).toBeNull()
})

it('a delete in flight disables its icon, so a second click sends nothing', async () => {
  let release!: () => void
  const gate = new Promise<void>((r) => {
    release = () => r()
  })
  let deletes = 0
  server.use(
    http.delete(`${API_BASE}/done_log_entries/:id`, async () => {
      deletes += 1
      await gate
      return new HttpResponse(null, { status: 204 })
    }),
    ...doneLogHandlers({ '2026-11-28': ['Keep'] }),
  )
  const user = userEvent.setup()
  renderCard()

  await user.click(await screen.findByRole('button', { name: 'Delete Keep' }))
  await user.click(await screen.findByRole('button', { name: 'Delete' }))

  const icon = await screen.findByRole('button', { name: 'Delete Keep' })
  await waitFor(() => expect(icon).toBeDisabled())
  await waitFor(() => expect(deletes).toBe(1))
  await user.click(icon)
  expect(deletes).toBe(1)

  release()
  await waitFor(() => expect(screen.queryByRole('button', { name: 'Edit Keep' })).toBeNull())
})
