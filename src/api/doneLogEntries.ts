import { apiErrorFrom, apiFetch } from './client'

// One line of the Done Log. Text may be blank or repeated, so a line is told apart by its id.
export type DoneLogEntry = { id: number; text: string }

// GET /done_log_entries?date=YYYY-MM-DD: the day's lines, oldest first. Rejects with an ApiError on a non-2xx answer.
export async function listDoneLogEntries(date: string): Promise<DoneLogEntry[]> {
  const response = await apiFetch(`/done_log_entries?date=${date}`)
  if (!response.ok) throw await apiErrorFrom(response)
  const body = (await response.json()) as { done_log_entries: DoneLogEntry[] }
  return body.done_log_entries
}

// POST /done_log_entries. Resolves the created line; the text comes back with surrounding spaces stripped. Rejects with
// an ApiError otherwise: a 422 says what is wrong with the text.
export async function createDoneLogEntry(date: string, text: string): Promise<DoneLogEntry> {
  const response = await apiFetch('/done_log_entries', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ done_log_entry: { date, text } }),
  })
  if (!response.ok) throw await apiErrorFrom(response)
  const body = (await response.json()) as { done_log_entry: DoneLogEntry }
  return body.done_log_entry
}

// PATCH /done_log_entries/:id. Resolves the line as saved, with the text's surrounding spaces stripped. Rejects with an
// ApiError otherwise: a 422 says what is wrong with the text, and a 404 means the line is gone.
export async function updateDoneLogEntry(id: number, text: string): Promise<DoneLogEntry> {
  const response = await apiFetch(`/done_log_entries/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ done_log_entry: { text } }),
  })
  if (!response.ok) throw await apiErrorFrom(response)
  const body = (await response.json()) as { done_log_entry: DoneLogEntry }
  return body.done_log_entry
}

// DELETE /done_log_entries/:id. Resolves on 204, and also on 404: a line that is already gone (deleted in another tab)
// is what was wanted. `alreadyGone` says which, so the caller can fetch again to catch up. Rejects with an ApiError on
// any other answer.
export async function deleteDoneLogEntry(id: number): Promise<{ alreadyGone: boolean }> {
  const response = await apiFetch(`/done_log_entries/${id}`, { method: 'DELETE' })
  if (response.status === 404) return { alreadyGone: true }
  if (!response.ok) throw await apiErrorFrom(response)
  return { alreadyGone: false }
}
