import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, expect, it, vi } from 'vitest';
import type { BudgetMonth } from '@/domain';
import { apiClient } from '@/lib/api/client';
import { SplitDialog } from '../SplitDialog';

type Buckets = Parameters<typeof SplitDialog>[0]['buckets'];
const save = vi.spyOn(apiClient, 'updateSplit');
const bucket = (name: string, percentage: number, salaryMinor: number, locked = false) =>
  ({ id: name, name, percentage, salaryMinor, locked, spentMinor: 0 }) as Buckets[number];

beforeEach(() => {
  save.mockReset().mockResolvedValue([]);
  // As saved after typing Rs 5,000 and Rs 4,000 out of Rs 75,000.
  render(
    <QueryClientProvider client={new QueryClient()}>
      <SplitDialog
        open
        onClose={() => {}}
        month={{ currency: 'PKR', incomeMinor: 7_500_000 } as BudgetMonth}
        buckets={[
          bucket('Living', 33, 2_475_000),
          bucket('Learning', 6.67, 500_000),
          bucket('Fun', 5.33, 400_000),
          bucket('Investing', 55, 4_125_000, true),
        ]}
      />
    </QueryClientProvider>,
  );
});
const type = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const saved = async () => {
  await waitFor(() => expect(save).toHaveBeenCalledOnce());
  return save.mock.calls[0]![0].map((s) => [s.percentage, s.amountMinor]);
};

it('shows saved amounts, and saves typed ones exactly', async () => {
  expect(screen.getByLabelText('Learning, amount')).toHaveValue('5,000');
  type('Learning, amount', '4,999.99');
  type('Fun, amount', '4,000.01');
  press('Save split');
  expect(await saved()).toEqual([
    [33, 2_475_000],
    [6.67, 499_999],
    [5.33, 400_001],
    [55, 4_125_000],
  ]);
});

it('saves percentages that add up to 100, and leaves the typed amount alone', async () => {
  type('Fun, percent', '5.32');
  type('Living, percent', '33.01');
  press('Save split');
  const rows = await saved();
  expect(rows[1]).toEqual([6.67, 500_000]);
  expect(rows.reduce((sum, [, minor]) => sum + minor!, 0)).toBe(7_500_000);
});

it.each([
  ['Fun, percent', '5.333', 'Use at most two decimal places.'],
  ['Fun, percent', '100.01', 'A share can’t be more than 100%.'],
  ['Fun, percent', 'abc', 'Enter a number.'],
  ['Fun, amount', '4,000.005', 'Use at most two decimal places.'],
  ['Fun, amount', '75,000.01', 'An amount can’t be more than your salary.'],
])('refuses %s of %s', (label, value, message) => {
  type(label, value);
  expect(screen.getByText(message)).toBeInTheDocument();
  press('Save split');
  expect(save).not.toHaveBeenCalled();
});

it('refuses amounts even one rupee short of the salary, until they are filled', async () => {
  type('Fun, amount', '3,999');
  press('Save split');
  expect(save).not.toHaveBeenCalled();
  press('Fill to 100%');
  press('Save split');
  expect((await saved()).map(([, minor]) => minor)).toEqual([
    2_475_083, 500_017, 399_900, 4_125_000,
  ]);
});
