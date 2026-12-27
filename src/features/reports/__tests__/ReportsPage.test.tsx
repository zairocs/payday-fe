import { beforeEach, expect, it } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { apiClient } from '@/lib/api/client';
import { resetMockDb } from '@/lib/api/mockDb';
import { useAuthStore } from '@/store/authStore';
import { ReportsPage } from '@/features/reports/ReportsPage';

const show = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ReportsPage />
    </QueryClientProvider>,
  );
/** The page text without spaces, so a label and its value read "SalaryPKR5,000.00". */
const page = () => document.body.textContent!.replace(/\s/g, '');

beforeEach(async () => {
  resetMockDb();
  const { user } = await apiClient.login('user@payday.demo', 'x');
  useAuthStore.setState({ user });
  // A second month: 1,995.00 left over goes to Investing, then 100.00 is spent.
  const { buckets } = await apiClient.getDashboard(user.id);
  const id = (name: string) => buckets.find((b) => b.name === name)!.id;
  await apiClient.startSalaryMonth(
    user.id,
    { incomeMinor: 500_000, label: 'January', carryOverTo: id('Investing') },
    'k',
  );
  await apiClient.addExpense(
    user.id,
    { bucketId: id('Living'), amountMinor: 10_000, note: 'Food' },
    'k2',
  );
});

it('clears the month to show everything, counting carried money once', async () => {
  show();
  expect(await screen.findByLabelText('Month')).toHaveTextContent('January');
  expect(page()).toContain('SalaryPKR5,000.00');

  await userEvent.click(screen.getByRole('button', { name: 'Clear month' }));
  expect(screen.getByLabelText('Month')).toHaveTextContent('All time');
  expect(screen.getByLabelText('Month')).toHaveFocus();
  expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Clear month' })).not.toBeInTheDocument();
  expect(page()).toContain('SalaryPKR10,000.00');
  expect(page()).toContain('SetasidePKR7,495.00');
  expect(page()).toContain('SpentPKR355.00');
  expect(page()).toContain('LefttospendPKR2,150.00');

  // Each bucket is one row, added up over both months.
  const row = within(screen.getByRole('table')).getByRole('row', { name: /^Living/ });
  expect(row).toHaveTextContent(/3,000\.00.*313\.00/);
});

it('has All time in the list too, and can go back to a month', async () => {
  show();
  await userEvent.click(await screen.findByLabelText('Month'));
  await userEvent.click(screen.getByRole('option', { name: 'All time' }));
  expect(page()).toContain('SalaryPKR10,000.00');
  await userEvent.click(screen.getByLabelText('Month'));
  await userEvent.click(screen.getByRole('option', { name: 'December Payday' }));
  expect(page()).toContain('SpentPKR255.00');
});
