import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { PlusIcon } from 'lucide-react'
import { useState } from 'react'
import { createDoneLogEntry, deleteDoneLogEntry, listDoneLogEntries, type DoneLogEntry } from '@/api/doneLogEntries'
import { ConfirmDeleteDialog } from '@/components/ConfirmDeleteDialog'
import { DoneLogLine } from '@/components/DoneLogLine'
import { TaskListNameInput } from '@/components/TaskListNameInput'
import { Button } from '@/components/ui/button'
import { refusal } from '@/lib/refusal'
import { useConfirmDelete } from '@/lib/useConfirmDelete'
import { useDraft } from '@/lib/useDraft'

// The lines of one day, oldest first. The list is cached per day, so moving away from a day and back shows it at once
// while a fresh copy loads.
// The add row sits after the last line. A blank draft is closed without a request; a failed add keeps its text in the
// box and the card shows why.
export function DoneLogLines({ date, onError }: { date: string; onError: (message: string | null) => void }) {
  const queryClient = useQueryClient()
  const { drafting, setDrafting, closeDraft, plusRef } = useDraft()
  const del = useConfirmDelete<DoneLogEntry>(() => plusRef.current)
  const [deletingIds, setDeletingIds] = useState<number[]>([])

  // Pessimistic: the line stays until the server has answered, then leaves the cache. A 404 means the line was already
  // gone, which is what was wanted, so the day is fetched again quietly to catch up.
  const remove = useMutation({
    mutationFn: ({ entry }: { date: string; entry: DoneLogEntry }) => deleteDoneLogEntry(entry.id),
    onMutate: ({ entry }) => {
      onError(null)
      setDeletingIds((ids) => [...ids, entry.id])
    },
    onSuccess: ({ alreadyGone }, { date, entry }) => {
      queryClient.setQueryData<DoneLogEntry[]>(['done_log_entries', date], (old) => old?.filter((e) => e.id !== entry.id))
      if (alreadyGone) {
        void queryClient.invalidateQueries({ queryKey: ['done_log_entries', date], exact: true })
      }
    },
    onError: (_e, { entry }) => onError(`Couldn't delete '${entry.text}'. Try again.`),
    onSettled: (_result, _error, { entry }) => setDeletingIds((ids) => ids.filter((id) => id !== entry.id)),
  })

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
    <>
      <ul aria-label="Done Log lines" className="grid gap-1">
        {data.map((entry) => (
          <DoneLogLine
            key={entry.id}
            entry={entry}
            date={date}
            onError={onError}
            onAskToDelete={del.ask}
            deleting={deletingIds.includes(entry.id)}
          />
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
      <ConfirmDeleteDialog
        open={del.open}
        onOpenChange={del.setOpen}
        title={del.target ? `Delete '${del.target.text}'?` : 'Delete this line?'}
        onConfirm={() => {
          if (del.target) remove.mutate({ date, entry: del.target })
        }}
        focusAfterClose={del.focusAfterClose}
      />
    </>
  )
}
