import { useId, useState } from 'react'
import type { DailyLogField } from '@/api/dailyLogs'

// One Daily Log prompt: its label and a textarea holding the answer. The textarea starts from the saved answer and
// keeps the edited text only in this component. Saving is not wired up yet, so date and field are accepted for the
// later save but not read here.
export function DailyLogAnswer(props: {
  date: string
  field: DailyLogField
  label: string
  saved: string
}) {
  const { label, saved } = props
  const id = useId()
  const [draft, setDraft] = useState(saved)

  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-sm">
        {label}
      </label>
      <textarea
        id={id}
        rows={4}
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        className="min-h-24 w-full resize-y rounded-md border border-border bg-transparent px-3 py-2 text-sm outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
      />
    </div>
  )
}
