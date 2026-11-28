import { apiErrorFrom, apiFetch } from './client'

export type DailyLog = { date: string; yesterday: string; excited_about: string; plans: string; struggling_with: string }

export type DailyLogField = Exclude<keyof DailyLog, 'date'>

export type DailyLogChanges = Partial<Pick<DailyLog, DailyLogField>>

// GET /daily_logs/:date. Resolves the four answers for that day, with "" for any unanswered prompt. Throws
// apiErrorFrom on a non-2xx answer.
export async function getDailyLog(date: string): Promise<DailyLog> {
  const response = await apiFetch(`/daily_logs/${date}`)
  if (!response.ok) throw await apiErrorFrom(response)
  const body = (await response.json()) as { daily_log: DailyLog }
  return body.daily_log
}

// PATCH /daily_logs/:date. Changes only the answers sent and resolves the full log as saved. Throws apiErrorFrom
// on a non-2xx answer, such as a 422 when an answer is over 10,000 characters.
export async function updateDailyLog(date: string, changes: DailyLogChanges): Promise<DailyLog> {
  const response = await apiFetch(`/daily_logs/${date}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ daily_log: changes }),
  })
  if (!response.ok) throw await apiErrorFrom(response)
  const body = (await response.json()) as { daily_log: DailyLog }
  return body.daily_log
}
