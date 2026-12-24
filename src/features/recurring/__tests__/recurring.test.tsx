import { beforeEach, describe, expect, it, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { apiClient } from '@/lib/api/client';
import { createSeedDatabase } from '@/lib/api/mockDb';
import { useAuthStore } from '@/store/authStore';
import { getBillDue } from '@/features/recurring/due';
import { RecurringPage } from '@/features/recurring/RecurringPage';

const db = createSeedDatabase();
const buckets = db.buckets.filter((b) => b.userId === db.users[0]!.id);
const bill = db.recurring[0]!;

describe('getBillDue', () => {
  const now = new Date('2026-12-25T10:00:00Z');
  it.each([
    [25, 'Due today'],
    [26, 'Due tomorrow'],
    [28, 'Due in 3 days'],
    [24, 'Was due yesterday'],
    [10, 'Was due 15 days ago'],
  ])('day %i reads "%s"', (dayOfMonth, label) => {
    expect(getBillDue({ ...bill, dayOfMonth }, now).label).toBe(label);
  });

  it('counts a bill as paid only in the month it was logged', () => {
    expect(getBillDue({ ...bill, lastLoggedMonthKey: '2026-12' }, now).paid).toBe(true);
    expect(getBillDue({ ...bill, lastLoggedMonthKey: '2026-11' }, now).paid).toBe(false);
  });
});

describe('RecurringPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    useAuthStore.setState({ user: db.users[0]! });
    vi.spyOn(apiClient, 'listRecurring').mockResolvedValue([bill]);
    vi.spyOn(apiClient, 'getBuckets').mockResolvedValue(buckets);
    render(
      <QueryClientProvider client={new QueryClient()}>
        <RecurringPage />
      </QueryClientProvider>,
    );
  });

  it('asks before deleting a bill', async () => {
    const remove = vi.spyOn(apiClient, 'deleteRecurring').mockResolvedValue();
    // The table and the phone cards both render here, because jsdom doesn't apply the CSS.
    await userEvent.click(
      (await screen.findAllByRole('button', { name: `Delete ${bill.name}` }))[0]!,
    );
    expect(remove).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Delete bill' }));
    await waitFor(() => expect(remove).toHaveBeenCalledWith(db.users[0]!.id, bill.id));
  });

  it('shows an error beside each missing field and saves nothing', async () => {
    const create = vi.spyOn(apiClient, 'createRecurring');
    await userEvent.click(await screen.findByRole('button', { name: 'New bill' }));
    await userEvent.click(screen.getByRole('button', { name: 'Save bill' }));
    expect(await screen.findByText('Enter the bill’s name.')).toBeInTheDocument();
    expect(screen.getByText('Enter an amount.')).toBeInTheDocument();
    expect(create).not.toHaveBeenCalled();
  });
});
