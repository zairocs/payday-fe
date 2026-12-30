import { beforeEach, expect, it, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { SinkingFund } from '@/domain';
import { apiClient } from '@/lib/api/client';
import { useAuthStore } from '@/store/authStore';
import { bucketId, buckets, fund, user } from '@/test/fixtures';
import { FundDialog } from '@/features/sinking-funds/components/FundDialog';

const create = vi.spyOn(apiClient, 'createSinkingFund');
const update = vi.spyOn(apiClient, 'updateSinkingFund');
const type = (label: string | RegExp, text: string) =>
  userEvent.type(screen.getByLabelText(label), text);
const save = () => userEvent.click(screen.getByRole('button', { name: 'Save sinking fund' }));

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-20T10:00:00Z') });
  create.mockReset().mockResolvedValue(fund);
  update.mockReset().mockResolvedValue(fund);
  useAuthStore.setState({ user });
  return () => void vi.useRealTimers();
});

function open(editing: SinkingFund | null = null) {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <FundDialog open onClose={() => {}} fund={editing} buckets={buckets} currency="PKR" />
    </QueryClientProvider>,
  );
}

it('shows when a yearly amount will be enough, and saves it', async () => {
  open();
  await save();
  expect(await screen.findAllByText('Enter an amount.')).toHaveLength(2);
  await type('What are you saving for?', 'Laptop');
  await type('Price or amount needed', '100,000');
  await type('Amount to add each time', '40,000');
  expect(screen.getByRole('status')).toHaveTextContent(
    'You can buy it in Dec 2028, 2 years from now. That’s 3 yearly payments, starting this month.',
  );
  await userEvent.click(screen.getByRole('radio', { name: 'Every month' }));
  expect(screen.getByRole('status')).toHaveTextContent('Feb 2027, 2 months from now');
  await userEvent.click(screen.getByRole('radio', { name: 'Every year' }));
  await save();
  await waitFor(() =>
    expect(create).toHaveBeenCalledWith({
      name: 'Laptop',
      targetMinor: 10_000_000,
      savedMinor: 0,
      contributionMinor: 4_000_000,
      everyMonths: 12,
      bucketId: bucketId('Sinking funds'),
    }),
  );
});

it('refuses an amount that would take over 50 years', async () => {
  open();
  await type('What are you saving for?', 'House');
  await type('Price or amount needed', '100,000');
  await type('Amount to add each time', '100');
  await save();
  expect(await screen.findByText(/more than 50 years/)).toBeInTheDocument();
  expect(create).not.toHaveBeenCalled();
});

it('still plans by date, ignoring the hidden amount', async () => {
  open();
  await type('What are you saving for?', 'Insurance');
  await type('Price or amount needed', '600');
  await type('Amount to add each time', 'abc');
  await userEvent.click(screen.getByRole('radio', { name: 'I need it by a date' }));
  expect(screen.getByText(/Set aside PKR\s100\.00 each month/)).toBeInTheDocument();
  await save();
  await waitFor(() =>
    expect(create).toHaveBeenCalledWith(expect.objectContaining({ dueMonth: '2027-06' })),
  );
  expect(create.mock.calls[0]![0]).not.toHaveProperty('contributionMinor');
});

it('edits a fund, leaving out a saved amount that wasn’t changed', async () => {
  open(fund);
  expect(screen.getByRole('heading', { name: 'Edit sinking fund' })).toBeInTheDocument();
  const price = screen.getByLabelText('Price or amount needed');
  expect(price).toHaveValue('1200.00');
  expect(screen.getByLabelText(/Saved so far/)).toHaveValue('600.00');
  await userEvent.clear(price);
  await userEvent.type(price, '1,800');
  await save();
  await waitFor(() =>
    expect(update).toHaveBeenCalledWith(fund.id, {
      name: 'Car insurance',
      targetMinor: 180_000,
      dueMonth: '2027-06',
      bucketId: fund.bucketId,
    }),
  );
  expect(create).not.toHaveBeenCalled();
});

it('switches a fund to a fixed amount and corrects what is saved', async () => {
  open(fund);
  await userEvent.click(screen.getByRole('radio', { name: 'I’ll add a set amount' }));
  await userEvent.click(screen.getByRole('radio', { name: 'Every month' }));
  await type('Amount to add each time', '100');
  await userEvent.clear(screen.getByLabelText(/Saved so far/));
  await save();
  await waitFor(() =>
    expect(update).toHaveBeenCalledWith(fund.id, {
      name: 'Car insurance',
      targetMinor: 120_000,
      savedMinor: 0,
      contributionMinor: 10_000,
      everyMonths: 1,
      bucketId: fund.bucketId,
    }),
  );
});

it('can rename a fund that is overdue', async () => {
  open({ ...fund, dueMonth: '2026-10' });
  await type('What are you saving for?', ' 2');
  await save();
  await waitFor(() =>
    expect(update).toHaveBeenCalledWith(
      fund.id,
      expect.objectContaining({ name: 'Car insurance 2', dueMonth: '2026-10' }),
    ),
  );
});
