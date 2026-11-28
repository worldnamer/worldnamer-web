import { useState } from 'react'
import { DoneLogLines } from '@/components/DoneLogLines'
import { formatDueDate, toIso } from '@/lib/isoDate'

// The Done Log card. It opens on today, which is read once when the card mounts, so a page left open past midnight
// keeps the day it loaded on. Each line is one day's entry, listed oldest first.
export function DoneLogCard() {
  const [today] = useState(() => toIso(new Date()))
  // Set when a line cannot be added; cleared as the next add starts.
  const [error, setError] = useState<string | null>(null)

  return (
    <section aria-labelledby="done-log-heading" className="w-full">
      <div className="flex min-h-10 items-center justify-between gap-3 border-b border-border pb-2">
        <h2 id="done-log-heading" className="font-display text-xl tracking-wide">
          Done Log
        </h2>
        <time dateTime={today} className="text-sm text-muted-foreground">
          {formatDueDate(today, Number(today.slice(0, 4)))}
        </time>
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <div className="py-3">
        <DoneLogLines date={today} onError={setError} />
      </div>
    </section>
  )
}
