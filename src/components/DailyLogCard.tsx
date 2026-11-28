import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { getDailyLog, type DailyLogField } from '@/api/dailyLogs'
import { DailyLogAnswer } from '@/components/DailyLogAnswer'
import { DailyLogDayNav } from '@/components/DailyLogDayNav'
import { toIso } from '@/lib/isoDate'

// The four Daily Log prompts, in the order they appear on the card.
const prompts: { field: DailyLogField; label: string }[] = [
  { field: 'yesterday', label: 'Yesterday, I...' },
  { field: 'excited_about', label: "One thing I'm excited about right now is..." },
  { field: 'plans', label: 'Some things I plan to accomplish today are...' },
  { field: 'struggling_with', label: "One thing I'm struggling with today is..." },
]

// The Daily Log card. It opens on today, which is read once when the card mounts, so a page left open past midnight
// keeps the day it loaded on. The header's controls move the card between days, and each day's answers are loaded
// and saved separately.
export function DailyLogCard() {
  const [today] = useState(() => toIso(new Date()))
  const [selected, setSelected] = useState(today)
  const { data, isError } = useQuery({
    queryKey: ['daily_logs', selected],
    queryFn: () => getDailyLog(selected),
    retry: false,
  })

  return (
    <section aria-labelledby="daily-log-heading" className="w-full">
      <div className="flex min-h-10 items-center justify-between gap-3 border-b border-border pb-2">
        <h2 id="daily-log-heading" className="font-display text-xl tracking-wide">
          Daily Log
        </h2>
        <DailyLogDayNav selected={selected} today={today} onSelect={setSelected} />
      </div>
      <div className="flex flex-col gap-4 py-3">
        {isError ? (
          <p role="alert" className="text-destructive">
            Couldn't load the daily log. Try reloading the page.
          </p>
        ) : data ? (
          prompts.map(({ field, label }) => (
            <DailyLogAnswer
              key={`${selected}:${field}`}
              date={selected}
              field={field}
              label={label}
              saved={data[field]}
            />
          ))
        ) : (
          <p className="text-muted-foreground">Loading daily log...</p>
        )}
      </div>
    </section>
  )
}
