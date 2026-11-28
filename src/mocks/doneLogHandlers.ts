import { http, HttpResponse } from 'msw'
import { API_BASE, errorBody, LOGIN_TOKEN, REFRESH_TOKEN } from '@/mocks/handlers'

// The Done Log lines. doneLogHandlers(initial) keeps one in-memory list of lines, in the order they were added, that its
// handlers share. Initial texts, keyed by date, get ids 1, 2, ... in the order given. Opt-in like the others:
// server.use(...doneLogHandlers({ '2026-11-28': ['Shipped the login page'] })).
type StoredLine = { id: number; date: string; text: string }

const unauthenticated = () => HttpResponse.json(errorBody('unauthenticated', 'Unauthenticated.'), { status: 401 })
const badRequest = () => HttpResponse.json(errorBody('bad_request', 'Request body is malformed.'), { status: 400 })
const notFound = () => HttpResponse.json(errorBody('not_found', 'Not found.'), { status: 404 })
const unprocessable = (message: string) => HttpResponse.json(errorBody('validation_failed', message), { status: 422 })

// True for the two tokens the session handlers hand out.
function hasMockToken(request: Request) {
  const auth = request.headers.get('Authorization')
  return auth === `Bearer ${REFRESH_TOKEN}` || auth === `Bearer ${LOGIN_TOKEN}`
}

// The message for text the API refuses, or null when the stripped text is acceptable.
function textProblem(text: string): string | null {
  if (text === '') return "Text can't be blank."
  if ([...text].length > 200) return 'Text is too long (maximum is 200 characters).'
  if (/[\r\n]/.test(text)) return "Text can't have a line break."
  return null
}

export function doneLogHandlers(initial: Record<string, string[]> = {}) {
  const lines: StoredLine[] = []
  for (const [date, texts] of Object.entries(initial)) {
    for (const text of texts) lines.push({ id: lines.length + 1, date, text })
  }
  let nextId = lines.length + 1

  // The day's lines, oldest first; a missing date is refused with 400.
  const list = http.get(`${API_BASE}/done_log_entries`, ({ request }) => {
    if (!hasMockToken(request)) return unauthenticated()
    const date = new URL(request.url).searchParams.get('date')
    if (date === null) {
      const message = 'Date must be a real date in the form YYYY-MM-DD.'
      return HttpResponse.json(errorBody('bad_request', message), { status: 400 })
    }
    const day = lines.filter((line) => line.date === date).map(({ id, text }) => ({ id, text }))
    return HttpResponse.json({ done_log_entries: day })
  })

  // Reads { done_log_entry: { date, text } } as the API does: the text stripped, and the 422 for text it refuses.
  const create = http.post(`${API_BASE}/done_log_entries`, async ({ request }) => {
    if (!hasMockToken(request)) return unauthenticated()
    const body = (await request.json().catch(() => null)) as {
      done_log_entry?: { date?: string; text?: string | null }
    } | null
    if (!body?.done_log_entry) return badRequest()
    const text = (body.done_log_entry.text ?? '').trim()
    const problem = textProblem(text)
    if (problem) return unprocessable(problem)
    const line = { id: nextId++, date: String(body.done_log_entry.date ?? ''), text }
    lines.push(line)
    return HttpResponse.json({ done_log_entry: { id: line.id, text: line.text } }, { status: 201 })
  })

  // Changes the text of a line in the list; an id not in the list gets 404, as a deleted line does.
  const update = http.patch(`${API_BASE}/done_log_entries/:id`, async ({ request, params }) => {
    if (!hasMockToken(request)) return unauthenticated()
    const line = lines.find((l) => String(l.id) === params.id)
    if (!line) return notFound()
    const body = (await request.json().catch(() => null)) as { done_log_entry?: { text?: string | null } } | null
    if (!body?.done_log_entry) return badRequest()
    const text = (body.done_log_entry.text ?? '').trim()
    const problem = textProblem(text)
    if (problem) return unprocessable(problem)
    line.text = text
    return HttpResponse.json({ done_log_entry: { id: line.id, text: line.text } })
  })

  // 204 for a line in the list; 404 for any other id, including one already deleted.
  const remove = http.delete(`${API_BASE}/done_log_entries/:id`, ({ request, params }) => {
    if (!hasMockToken(request)) return unauthenticated()
    const index = lines.findIndex((l) => String(l.id) === params.id)
    if (index === -1) return notFound()
    lines.splice(index, 1)
    return new HttpResponse(null, { status: 204 })
  })

  return [list, create, update, remove]
}
