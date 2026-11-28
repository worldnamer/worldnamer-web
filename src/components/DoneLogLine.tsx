import { Trash2Icon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { DoneLogEntry } from '@/api/doneLogEntries'
import { revealOnHover } from '@/lib/revealOnHover'
import { cn } from '@/lib/utils'

// One line of the Done Log. The text is a button that will open it for editing, and the delete icon appears on hover
// where the device can hover. Both are wired up in later steps; for now they only render.
export function DoneLogLine({ entry, date }: { entry: DoneLogEntry; date: string }) {
  return (
    <li
      data-date={date}
      className="group flex items-center gap-2 text-muted-foreground transition-colors hover:text-foreground"
    >
      <button
        type="button"
        aria-label={`Edit ${entry.text}`}
        title={entry.text}
        className="min-h-8 min-w-0 flex-1 truncate rounded-md px-1 py-1 text-left text-sm outline-none focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-ring/50"
      >
        {entry.text}
      </button>
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        className={cn('text-muted-foreground hover:text-foreground', revealOnHover)}
        aria-label={`Delete ${entry.text}`}
      >
        <Trash2Icon />
      </Button>
    </li>
  )
}
