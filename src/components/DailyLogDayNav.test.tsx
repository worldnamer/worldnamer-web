import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { DailyLogDayNav } from './DailyLogDayNav';

describe('DailyLogDayNav', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 10, 28, 9, 0));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('calls onSelect with the day before when Previous day is pressed', async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    render(<DailyLogDayNav selected="2026-11-28" today="2026-11-28" onSelect={onSelect} />);

    await user.click(screen.getByRole('button', { name: 'Previous day' }));

    expect(onSelect).toHaveBeenCalledWith('2026-11-27');
  });

  it('calls onSelect with the day after when Next day is pressed', async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    render(<DailyLogDayNav selected="2026-11-27" today="2026-11-28" onSelect={onSelect} />);

    await user.click(screen.getByRole('button', { name: 'Next day' }));

    expect(onSelect).toHaveBeenCalledWith('2026-11-28');
  });

  it('disables Next day on today and enables it on an earlier day', () => {
    const onSelect = vi.fn();
    const { rerender } = render(
      <DailyLogDayNav selected="2026-11-28" today="2026-11-28" onSelect={onSelect} />,
    );

    expect(screen.getByRole('button', { name: 'Next day' })).toBeDisabled();

    rerender(<DailyLogDayNav selected="2026-11-27" today="2026-11-28" onSelect={onSelect} />);

    expect(screen.getByRole('button', { name: 'Next day' })).toBeEnabled();
  });

  it('shows a day in another year with its year', () => {
    render(<DailyLogDayNav selected="2025-12-31" today="2026-11-28" onSelect={vi.fn()} />);

    expect(screen.getByText('Dec 31, 2025')).toBeInTheDocument();
  });
});
