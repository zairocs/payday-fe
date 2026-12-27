import { beforeEach, expect, it, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { apiClient } from '@/lib/api/client';
import { useAuthStore } from '@/store/authStore';
import { bucketId, buckets, month, user } from '@/test/fixtures';
import { SalaryDialog } from '@/features/dashboard/components/SalaryDialog';

function show(leftMinor: number) {
  useAuthStore.setState({ user });
  render(
    <QueryClientProvider client={new QueryClient()}>
      <SalaryDialog
        open
        onClose={() => {}}
        currentMonthLabel="December Payday"
        leftMinor={leftMinor}
        buckets={buckets}
      />
    </QueryClientProvider>,
  );
}

const start = vi.spyOn(apiClient, 'startSalaryMonth');
beforeEach(() => void start.mockReset().mockResolvedValue(month));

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
    expect(start).toHaveBeenCalledWith(
      { incomeMinor: 500_000, carryOverTo: bucketId('Investing') },
      expect.any(String),
    ),
  );
});

it('doesn’t offer it when nothing is left', () => {
  show(0);
  expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
});
