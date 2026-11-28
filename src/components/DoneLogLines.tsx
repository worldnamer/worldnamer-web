import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { PlusIcon } from 'lucide-react'
import { createDoneLogEntry, listDoneLogEntries, type DoneLogEntry } from '@/api/doneLogEntries'
import { DoneLogLine } from '@/components/DoneLogLine'
import { TaskListNameInput } from '@/components/TaskListNameInput'
import { Button } from '@/components/ui/button'
import { refusal } from '@/lib/refusal'
import { useDraft } from '@/lib/useDraft'

// The lines of one day, oldest first. The list is cached per day, so moving away from a day and back shows it at once
// while a fresh copy loads.
// The add row sits after the last line. A blank draft is closed without a request; a failed add keeps its text in the
// box and the card shows why.
export function DoneLogLines({ date, onError }: { date: string; onError: (message: string | null) => void }) {
  const queryClient = useQueryClient()
  const { drafting, setDrafting, closeDraft, plusRef } = useDraft()

  const add = useMutation({
    mutationFn: ({ date, text }: { date: string; text: string }) => createDoneLogEntry(date, text),
    onMutate: async ({ date }) => {
      onError(null)
      await queryClient.cancelQueries({ queryKey: ['done_log_entries', date], exact: true })
    },
    onSuccess: (entry, { date }) =>
      queryClient.setQueryData<DoneLogEntry[]>(['done_log_entries', date], (old) => (old ? [...old, entry] : old)),
    onError: (e) => onError(refusal(e) || "Couldn't add the line. Try again."),
  })

  // Resolves the text as saved, or null if it was not. Blank text closes the draft without a request.
  async function saveDraft(text: string, viaEnter: boolean) {
    if (text.trim() === '') {
      closeDraft(viaEnter)
      return ''
    }
    const entry = await add.mutateAsync({ date, text }).catch(() => null)
    if (entry === null) return null
    closeDraft(viaEnter)
    return entry.text
  }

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
        <DoneLogLine key={entry.id} entry={entry} date={date} onError={onError} />
      ))}
      {drafting ? (
        <li className="flex items-center">
          <TaskListNameInput
            name=""
            label="New done log line"
            autoFocus
            className="min-w-0 flex-1 focus-visible:ring-inset"
            onSave={saveDraft}
            onCancel={() => closeDraft(true)}
          />
        </li>
      ) : (
        <li className="flex items-center">
          <Button
            ref={plusRef}
            variant="ghost"
            size="icon-sm"
            className="focus-visible:ring-inset"
            aria-label="Add done log line"
            onClick={() => setDrafting(true)}
          >
            <PlusIcon />
          </Button>
        </li>
      )}
    </ul>
  )
}
