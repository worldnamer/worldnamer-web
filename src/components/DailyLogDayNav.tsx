import { useState } from 'react';
import { ChevronLeftIcon, ChevronRightIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { formatDueDate, fromIso, toIso } from '@/lib/isoDate';

/**
 * Previous and next day controls for the Daily Log card. Moving forward is
 * disabled on the current day so no day after today can be selected.
 */
export function DailyLogDayNav({
  selected,
  today,
  onSelect,
}: {
  selected: string;
  today: string;
  onSelect: (iso: string) => void;
}) {
  const [picking, setPicking] = useState(false);
  const shown = formatDueDate(selected, Number(today.slice(0, 4)));

  function pickDay(day: Date) {
    setPicking(false);
    onSelect(toIso(day));
  }

  return (
    <div className="flex items-center gap-1">
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label="Previous day"
        onClick={() => onSelect(toIso(fromIso(selected, -1)))}
      >
        <ChevronLeftIcon />
      </Button>
      {/* The date opens a calendar that shows the selected day's month. */}
      <Popover open={picking} onOpenChange={setPicking}>
        <PopoverTrigger asChild>
          <Button variant="ghost" size="sm" aria-label={`Choose a day, ${shown}`}>
            <time dateTime={selected} className="text-sm text-muted-foreground">
              {shown}
            </time>
          </Button>
        </PopoverTrigger>
        <PopoverContent
          aria-label={`Choose a day, ${shown}`}
          align="end"
          className="w-auto p-0"
          onOpenAutoFocus={(event) => event.preventDefault()}
        >
          <Calendar
            mode="single"
            required
            selected={fromIso(selected)}
            defaultMonth={fromIso(selected)}
            disabled={{ after: fromIso(today) }}
            onSelect={pickDay}
            autoFocus
          />
        </PopoverContent>
      </Popover>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label="Next day"
        disabled={selected >= today}
        onClick={() => onSelect(toIso(fromIso(selected, 1)))}
      >
        <ChevronRightIcon />
      </Button>
    </div>
  );
}
