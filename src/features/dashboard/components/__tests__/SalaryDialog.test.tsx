import { beforeEach, expect, it } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { loadMockDb, resetMockDb } from '@/lib/api/mockDb';
import { useAuthStore } from '@/store/authStore';
import { SalaryDialog } from '@/features/dashboard/components/SalaryDialog';

function show(leftMinor: number) {
  const db = loadMockDb();
  useAuthStore.setState({ user: db.users[0]! });
  render(
    <QueryClientProvider client={new QueryClient()}>
      <SalaryDialog
        open
        onClose={() => {}}
        currentMonthLabel="December Payday"
        leftMinor={leftMinor}
        buckets={db.buckets.filter((b) => b.userId === db.users[0]!.id)}
      />
    </QueryClientProvider>,
  );
}

beforeEach(() => void resetMockDb());

it('adds last month’s money to Investing when its text is pressed', async () => {
  show(199_500);
  const box = screen.getByRole('checkbox', { name: /^Invest the/ });
  expect(box).not.toBeChecked();
  await userEvent.click(screen.getByText(/^Invest the/));
  expect(box).toBeChecked();
  expect(screen.getByLabelText('Add it to')).toHaveTextContent('Investing');
  await userEvent.type(screen.getByLabelText('Amount received'), '5000');
  await userEvent.click(screen.getByRole('button', { name: 'Start budget month' }));
  await waitFor(() =>
    expect(
      loadMockDb().budgetMonths.find((m) => m.isActive && m.userId === loadMockDb().users[0]!.id),
    ).toMatchObject({
      incomeMinor: 500_000,
      carriedOverMinor: 199_500,
    }),
  );
});

it('doesn’t offer it when nothing is left', () => {
  show(0);
  expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
});
