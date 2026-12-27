import { expect, it, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { apiClient } from '@/lib/api/client';
import { createSeedDatabase } from '@/lib/api/mockDb';
import { useAuthStore } from '@/store/authStore';
import { RepaymentDialog } from '@/features/loans/components/RepaymentDialog';

it('rejects more than the balance, and a retry reuses the same key', async () => {
  const db = createSeedDatabase();
  useAuthStore.setState({ user: db.users[0]! });
  const repay = vi.spyOn(apiClient, 'repayLoan').mockRejectedValue(new Error('Offline'));
  render(
    <QueryClientProvider client={new QueryClient()}>
      <RepaymentDialog loan={db.loans[0]!} onClose={() => {}} />
    </QueryClientProvider>,
  );
  const amount = screen.getByLabelText('Amount');
  const save = () => userEvent.click(screen.getByRole('button', { name: 'Record repayment' }));
  await userEvent.clear(amount);
  await userEvent.type(amount, '100.01');
  await save();
  expect(await screen.findByText(/or less, the amount still to repay/)).toBeInTheDocument();
  expect(repay).not.toHaveBeenCalled();

  await userEvent.clear(amount);
  await userEvent.type(amount, '40');
  await save();
  await waitFor(() => expect(repay).toHaveBeenCalledTimes(1));
  await save();
  await waitFor(() => expect(repay).toHaveBeenCalledTimes(2));
  expect(repay.mock.calls[0]![2]).toBe(4_000);
  expect(repay.mock.calls[1]![3]).toBe(repay.mock.calls[0]![3]);
});
