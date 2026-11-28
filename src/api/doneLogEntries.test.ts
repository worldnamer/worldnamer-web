import { http, HttpResponse } from 'msw'
import { beforeEach, expect, it } from 'vitest'
import { clearAccessToken, setAccessToken } from '@/auth/tokenStore'
import { API_BASE, errorBody, REFRESH_TOKEN } from '@/mocks/handlers'
import { server } from '@/mocks/server'
import { ApiError } from './client'
import { createDoneLogEntry, deleteDoneLogEntry, listDoneLogEntries, updateDoneLogEntry } from './doneLogEntries'

beforeEach(() => {
  clearAccessToken()
  setAccessToken(REFRESH_TOKEN)
})

it("listDoneLogEntries sends the day in the query and resolves that day's lines in order", async () => {
  let date: string | null = null
  server.use(
    http.get(`${API_BASE}/done_log_entries`, ({ request }) => {
      date = new URL(request.url).searchParams.get('date')
      return HttpResponse.json({
        done_log_entries: [
          { id: 1, text: 'First' },
          { id: 2, text: 'Second' },
        ],
      })
    }),
  )
  await expect(listDoneLogEntries('2026-11-28')).resolves.toEqual([
    { id: 1, text: 'First' },
    { id: 2, text: 'Second' },
  ])
  expect(date).toBe('2026-11-28')
})

it('createDoneLogEntry sends the day and the text and resolves the created line', async () => {
  let body: unknown = null
  server.use(
    http.post(`${API_BASE}/done_log_entries`, async ({ request }) => {
      body = await request.clone().json()
      return HttpResponse.json({ done_log_entry: { id: 3, text: 'Bread' } }, { status: 201 })
    }),
  )
  await expect(createDoneLogEntry('2026-11-28', ' Bread ')).resolves.toEqual({ id: 3, text: 'Bread' })
  expect(body).toEqual({ done_log_entry: { date: '2026-11-28', text: ' Bread ' } })
})

it('updateDoneLogEntry sends only the text to the line and resolves the line as saved', async () => {
  let body: unknown = null
  server.use(
    http.patch(`${API_BASE}/done_log_entries/3`, async ({ request }) => {
      body = await request.clone().json()
      return HttpResponse.json({ done_log_entry: { id: 3, text: 'Eggs' } })
    }),
  )
  await expect(updateDoneLogEntry(3, 'Eggs')).resolves.toEqual({ id: 3, text: 'Eggs' })
  expect(body).toEqual({ done_log_entry: { text: 'Eggs' } })
})

it('deleteDoneLogEntry resolves alreadyGone false on a 204 and true on a 404', async () => {
  server.use(
    http.delete(`${API_BASE}/done_log_entries/3`, () => new HttpResponse(null, { status: 204 })),
    http.delete(`${API_BASE}/done_log_entries/4`, () => new HttpResponse(null, { status: 404 })),
  )
  await expect(deleteDoneLogEntry(3)).resolves.toEqual({ alreadyGone: false })
  await expect(deleteDoneLogEntry(4)).resolves.toEqual({ alreadyGone: true })
})

it('deleteDoneLogEntry rejects with an ApiError on a 500', async () => {
  server.use(http.delete(`${API_BASE}/done_log_entries/3`, () => new HttpResponse(null, { status: 500 })))
  const error = await deleteDoneLogEntry(3).catch((e: unknown) => e)
  expect(error).toBeInstanceOf(ApiError)
  expect(error).toMatchObject({ status: 500 })
})

it('createDoneLogEntry rejects with the server message on a 422', async () => {
  const message = 'Text is too long (maximum is 200 characters).'
  server.use(
    http.post(`${API_BASE}/done_log_entries`, () =>
      HttpResponse.json(errorBody('validation_failed', message), { status: 422 }),
    ),
  )
  const error = await createDoneLogEntry('2026-11-28', 'x'.repeat(201)).catch((e: unknown) => e)
  expect(error).toMatchObject({ status: 422, serverMessage: message })
})
