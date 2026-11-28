import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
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

  it("opens the picker on the shown day's month, with that day selected and focused", async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    render(<DailyLogDayNav selected="2026-10-15" today="2026-11-28" onSelect={onSelect} />);

    await user.click(screen.getByRole('button', { name: 'Choose a day, Oct 15' }));

    const dialog = await screen.findByRole('dialog', { name: 'Choose a day, Oct 15' });
    expect(within(dialog).getByRole('grid', { name: 'October 2026' })).toBeInTheDocument();
    const day = within(dialog).getByRole('button', {
      name: /^Thursday, October 15th, 2026, selected/,
    });
    await waitFor(() => expect(day).toHaveFocus());
  });

  it('shows a day in another year with its year', () => {
    render(<DailyLogDayNav selected="2025-12-31" today="2026-11-28" onSelect={vi.fn()} />);

    expect(screen.getByText('Dec 31, 2025')).toBeInTheDocument();
  });

  it('disables every day after today in the picker', async () => {
    const user = userEvent.setup();
    render(<DailyLogDayNav selected="2026-11-28" today="2026-11-28" onSelect={vi.fn()} />);

    await user.click(screen.getByRole('button', { name: 'Choose a day, Nov 28' }));

    const dialog = await screen.findByRole('dialog', { name: 'Choose a day, Nov 28' });
    expect(
      within(dialog).getByRole('button', { name: /^Sunday, November 29th, 2026/ }),
    ).toBeDisabled();
    expect(
      within(dialog).getByRole('button', { name: /^(Today, )?Saturday, November 28th, 2026/ }),
    ).toBeEnabled();
  });

  it('picking a day calls onSelect with that day, closes the picker and returns focus to the button', async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    render(<DailyLogDayNav selected="2026-11-28" today="2026-11-28" onSelect={onSelect} />);

    await user.click(screen.getByRole('button', { name: 'Choose a day, Nov 28' }));

    const dialog = await screen.findByRole('dialog', { name: 'Choose a day, Nov 28' });
    await user.click(
      within(dialog).getByRole('button', { name: /^(Today, )?Thursday, November 26th, 2026/ }),
    );

    expect(onSelect).toHaveBeenCalledWith('2026-11-26');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Choose a day, Nov 28' })).toHaveFocus(),
    );
  });
});
