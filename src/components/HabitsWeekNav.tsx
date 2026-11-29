import { useState } from 'react'
import { ChevronLeftIcon, ChevronRightIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Calendar } from '@/components/ui/calendar'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { fromIso } from '@/lib/isoDate'
import { formatWeekRange, weekStartOf } from '@/lib/week'

// Previous and next week controls for the Habits card, with the week's range between them. The range opens the same
// calendar the Daily Log uses, and picking a day shows the week that holds it. No week after the current one can be
// reached, and no day after today can be picked: there is nothing to tick there yet.
export function HabitsWeekNav({
  weekStart,
  today,
  onMove,
  onPick,
}: {
  weekStart: string
  today: string
  onMove: (weeks: number) => void
  onPick: (weekStart: string) => void
}) {
  const [picking, setPicking] = useState(false)
  const range = formatWeekRange(weekStart, Number(today.slice(0, 4)))
  const onCurrentWeek = weekStart >= weekStartOf(fromIso(today))

  function pickDay(day: Date) {
    setPicking(false)
    onPick(weekStartOf(day))
  }

  return (
    <div className="flex items-center gap-1">
      <Button variant="ghost" size="icon-sm" aria-label="Previous week" onClick={() => onMove(-1)}>
        <ChevronLeftIcon />
      </Button>
      <Popover open={picking} onOpenChange={setPicking}>
        <PopoverTrigger asChild>
          <Button variant="ghost" size="sm" aria-label={`Choose a week, ${range}`}>
            {/* A polite live region, so a screen reader reads the new range after Previous, Next or a pick. */}
            <span id="habits-range" aria-live="polite" className="text-sm text-muted-foreground">
              {range}
            </span>
          </Button>
        </PopoverTrigger>
        <PopoverContent
          aria-label={`Choose a week, ${range}`}
          align="end"
          className="w-auto p-0"
          onOpenAutoFocus={(event) => event.preventDefault()}
        >
          {/* The shown week's Monday is selected, and the calendar opens on its month. */}
          <Calendar
            mode="single"
            required
            selected={fromIso(weekStart)}
            defaultMonth={fromIso(weekStart)}
            disabled={{ after: fromIso(today) }}
            onSelect={pickDay}
            autoFocus
          />
        </PopoverContent>
      </Popover>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label="Next week"
        disabled={onCurrentWeek}
        onClick={() => onMove(1)}
      >
        <ChevronRightIcon />
      </Button>
    </div>
  )
}
