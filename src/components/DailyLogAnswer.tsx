import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useId, useLayoutEffect, useRef, useState } from 'react'
import { updateDailyLog, type DailyLog, type DailyLogField } from '@/api/dailyLogs'
import { refusal } from '@/lib/refusal'

// One Daily Log prompt: its label and a textarea holding the answer. The textarea starts from the saved answer and
// keeps the edited text in this component. The answer is saved when the box loses focus, and only if it changed since
// the last save. The draft is never replaced by the server's answer, so typing is not lost while a save is in flight.
export function DailyLogAnswer(props: {
  date: string
  field: DailyLogField
  label: string
  saved: string
}) {
  const { date, field, label, saved } = props
  const id = useId()
  const queryClient = useQueryClient()
  const [draft, setDraft] = useState(saved)
  // The text this box last loaded or saved. It changes only when a save succeeds.
  const lastSaved = useRef(saved)
  // The message under the box when the last save failed. The draft stays as typed, so the next blur tries again.
  const [error, setError] = useState<string | null>(null)
  const box = useRef<HTMLTextAreaElement>(null)

  // The box is as tall as its text. The CSS clamps that to between one and four lines, and to four while focused.
  // Measured in script rather than with field-sizing: content, which not every browser supports.
  useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${el.scrollHeight + el.offsetHeight - el.clientHeight}px`
  }, [draft])

  // Saves with the same scope run one after another, in order, so the last answer typed for this box wins.
  const save = useMutation({
    mutationFn: (text: string) => updateDailyLog(date, { [field]: text }),
    scope: { id: `daily-log:${date}:${field}` },
    onMutate: () => {
      setError(null)
    },
    onSuccess: (log, text) => {
      // Only this answer is written back: another answer's save may still be in flight.
      queryClient.setQueryData<DailyLog>(['daily_logs', date], (old) => old && { ...old, [field]: log[field] })
      lastSaved.current = text
    },
    onError: (e: Error) => {
      setError(refusal(e) || "Couldn't save your answer. Try again.")
    },
  })

  function saveOnBlur() {
    if (draft === lastSaved.current) return
    save.mutate(draft)
  }

  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-sm">
        {label}
      </label>
      <textarea
        ref={box}
        id={id}
        rows={1}
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={saveOnBlur}
        className="max-h-[calc(4lh+1rem+2px)] w-full resize-none overflow-y-auto rounded-md border border-border bg-transparent px-3 py-2 text-sm outline-none focus:min-h-[calc(4lh+1rem+2px)] focus-visible:ring-[3px] focus-visible:ring-ring/50"
      />
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  )
}
