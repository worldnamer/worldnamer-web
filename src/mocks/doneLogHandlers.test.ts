import { expect, it } from 'vitest'
import { API_BASE, REFRESH_TOKEN } from '@/mocks/handlers'
import { doneLogHandlers } from '@/mocks/doneLogHandlers'
import { server } from '@/mocks/server'

const headers = { Authorization: `Bearer ${REFRESH_TOKEN}`, 'Content-Type': 'application/json' }

it("doneLogHandlers lists a day's lines, adds, edits and deletes them, and refuses bad text as the API does", async () => {
  server.use(...doneLogHandlers({ '2026-11-28': ['First'] }))

  const listed = await fetch(`${API_BASE}/done_log_entries?date=2026-11-28`, { headers })
  expect(listed.status).toBe(200)
  expect(await listed.json()).toEqual({ done_log_entries: [{ id: 1, text: 'First' }] })

  const added = await fetch(`${API_BASE}/done_log_entries`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ done_log_entry: { date: '2026-11-28', text: '  Second  ' } }),
  })
  expect(added.status).toBe(201)
  expect(await added.json()).toEqual({ done_log_entry: { id: 2, text: 'Second' } })

  const blank = await fetch(`${API_BASE}/done_log_entries`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ done_log_entry: { date: '2026-11-28', text: '   ' } }),
  })
  expect(blank.status).toBe(422)
  expect(await blank.json()).toEqual({
    error: { code: 'validation_failed', message: "Text can't be blank." },
  })

  const edited = await fetch(`${API_BASE}/done_log_entries/2`, {
    method: 'PATCH',
    headers,
    body: JSON.stringify({ done_log_entry: { text: 'Third' } }),
  })
  expect(edited.status).toBe(200)
  expect(await edited.json()).toEqual({ done_log_entry: { id: 2, text: 'Third' } })

  const deleted = await fetch(`${API_BASE}/done_log_entries/1`, { method: 'DELETE', headers })
  expect(deleted.status).toBe(204)

  const deletedAgain = await fetch(`${API_BASE}/done_log_entries/1`, { method: 'DELETE', headers })
  expect(deletedAgain.status).toBe(404)
  expect(await deletedAgain.json()).toEqual({ error: { code: 'not_found', message: 'Not found.' } })

  const anonymous = await fetch(`${API_BASE}/done_log_entries?date=2026-11-28`)
  expect(anonymous.status).toBe(401)

  const withoutKey = await fetch(`${API_BASE}/done_log_entries`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ task: { text: 'Wrong key' } }),
  })
  expect(withoutKey.status).toBe(400)
  expect(await withoutKey.json()).toEqual({
    error: { code: 'bad_request', message: 'Request body is malformed.' },
  })
})
