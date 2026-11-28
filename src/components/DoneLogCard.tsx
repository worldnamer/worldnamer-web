import { useState } from 'react'
import { DailyLogDayNav } from '@/components/DailyLogDayNav'
import { DoneLogLines } from '@/components/DoneLogLines'
import { toIso } from '@/lib/isoDate'

// The Done Log card. It opens on today, which is read once when the card mounts, so a page left open past midnight
// keeps the day it loaded on. The day controls move the card to earlier days, never to a future one. Each line is one
// day's entry, listed oldest first.
export function DoneLogCard() {
  const [today] = useState(() => toIso(new Date()))
  const [selected, setSelected] = useState(today)
  // Set when a line cannot be added; cleared as the next add starts.
  const [error, setError] = useState<string | null>(null)

  return (
    <section aria-labelledby="done-log-heading" className="w-full">
      <div className="flex min-h-10 items-center justify-between gap-3 border-b border-border pb-2">
        <h2 id="done-log-heading" className="font-display text-xl tracking-wide">
          Done Log
        </h2>
        <DailyLogDayNav selected={selected} today={today} onSelect={setSelected} />
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <div className="py-3">
        <DoneLogLines key={selected} date={selected} onError={setError} />
      </div>
    </section>
  )
}
