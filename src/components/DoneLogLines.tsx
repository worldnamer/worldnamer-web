import { useQuery } from '@tanstack/react-query'
import { listDoneLogEntries } from '@/api/doneLogEntries'
import { DoneLogLine } from '@/components/DoneLogLine'

// The lines of one day, oldest first. The list is cached per day, so moving away from a day and back shows it at once
// while a fresh copy loads.
export function DoneLogLines({ date }: { date: string }) {
  const { data, isError } = useQuery({
    queryKey: ['done_log_entries', date],
    queryFn: () => listDoneLogEntries(date),
    retry: false,
    staleTime: 60_000,
  })

  if (isError) {
    return (
      <p role="alert" className="text-destructive">
        Couldn't load the done log. Try reloading the page.
      </p>
    )
  }

  if (!data) return <p className="text-muted-foreground">Loading done log...</p>

  return (
    <ul aria-label="Done Log lines" className="grid gap-1">
      {data.map((entry) => (
        <DoneLogLine key={entry.id} entry={entry} date={date} />
      ))}
    </ul>
  )
}
