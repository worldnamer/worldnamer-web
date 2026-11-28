import { ChevronLeftIcon, ChevronRightIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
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
      <time dateTime={selected} className="text-sm text-muted-foreground">
        {formatDueDate(selected, Number(today.slice(0, 4)))}
      </time>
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
