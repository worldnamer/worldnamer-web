import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Trash2Icon } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { ApiError } from '@/api/client'
import { updateDoneLogEntry, type DoneLogEntry } from '@/api/doneLogEntries'
import { TaskListNameInput } from '@/components/TaskListNameInput'
import { Button } from '@/components/ui/button'
import { refusal } from '@/lib/refusal'
import { revealOnHover } from '@/lib/revealOnHover'
import { cn } from '@/lib/utils'

// One line of the Done Log. The text is a button; clicking it swaps in a text box to edit the line in place, with the
// same Enter, blur and Escape behaviour as a task's text. The delete icon appears on hover where the device can hover.
// The edit's open state lives here, in the line, and `onError` sets the card's error line. Deleting is asked for by the
// card, which owns the confirm dialog: `onAskToDelete` gets the line and the button that was pressed, and `deleting`
// disables the button while the delete is in flight.
export function DoneLogLine({
  entry,
  date,
  onError,
  onAskToDelete,
  deleting,
}: {
  entry: DoneLogEntry
  date: string
  onError: (message: string | null) => void
  onAskToDelete: (entry: DoneLogEntry, button: HTMLElement) => void
  deleting: boolean
}) {
  const queryClient = useQueryClient()
  const [editing, setEditing] = useState(false)
  const editRef = useRef<HTMLButtonElement>(null)
  const refocusEdit = useRef(false)

  // The text button comes back when the box closes, so focus can only go back to it then.
  useEffect(() => {
    if (!editing && refocusEdit.current) {
      refocusEdit.current = false
      editRef.current?.focus()
    }
  }, [editing])

  // Closes the box. Focus goes back to the text after Enter or Escape; after a click elsewhere it stays there.
  function closeEdit(refocus: boolean) {
    refocusEdit.current = refocus
    setEditing(false)
  }

  // The date travels with the variables, so a save still in flight lands in the day it was made on.
  const edit = useMutation({
    mutationFn: ({ id, text }: { date: string; id: number; text: string }) => updateDoneLogEntry(id, text),
    scope: { id: `done-log-entry:${entry.id}` },
    onMutate: () => onError(null),
    onSuccess: (saved, { date }) =>
      queryClient.setQueryData<DoneLogEntry[]>(['done_log_entries', date], (old) =>
        old?.map((e) => (e.id === saved.id ? { ...e, text: saved.text } : e)),
      ),
    onError: (e, { date }) => {
      // A 404 means the line was deleted elsewhere: fetch the day again, quietly.
      if (e instanceof ApiError && e.status === 404) {
        void queryClient.invalidateQueries({ queryKey: ['done_log_entries', date], exact: true })
        return
      }
      onError(refusal(e) || "Couldn't save the line. Try again.")
    },
  })

  // Resolves the text as saved, or null if it was not (the card's line says why, and the box keeps its text). Text
  // that would not change once the API strips its spaces, or that is blank, is not sent at all.
  async function saveText(text: string, viaEnter: boolean) {
    if (text.trim() === entry.text || text.trim() === '') {
      closeEdit(viaEnter)
      return entry.text
    }
    const saved = await edit.mutateAsync({ date, id: entry.id, text }).catch(() => null)
    if (saved === null) return null
    closeEdit(viaEnter)
    return saved.text
  }

  return (
    <li
      data-date={date}
      className="group flex items-center gap-2 text-muted-foreground transition-colors hover:text-foreground"
    >
      {editing ? (
        <TaskListNameInput
          name={entry.text}
          label="Done log line"
          autoFocus
          className="min-w-0 flex-1 focus-visible:ring-inset"
          onSave={saveText}
          onCancel={() => closeEdit(true)}
        />
      ) : (
        <button
          ref={editRef}
          type="button"
          aria-label={`Edit ${entry.text}`}
          title={entry.text}
          className="min-h-8 min-w-0 flex-1 truncate rounded-md px-1 py-1 text-left text-sm outline-none focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-ring/50"
          onClick={() => setEditing(true)}
        >
          {entry.text}
        </button>
      )}
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        className={cn('text-muted-foreground hover:text-foreground', revealOnHover)}
        aria-label={`Delete ${entry.text}`}
        disabled={deleting}
        onClick={(event) => onAskToDelete(entry, event.currentTarget)}
      >
        <Trash2Icon />
      </Button>
    </li>
  )
}
