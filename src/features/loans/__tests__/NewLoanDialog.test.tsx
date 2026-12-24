import { beforeEach, describe, expect, it, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { LoanDirection } from '@/domain';
import { apiClient } from '@/lib/api/client';
import { createSeedDatabase } from '@/lib/api/mockDb';
import { useAuthStore } from '@/store/authStore';
import { NewLoanDialog } from '@/features/loans/components/NewLoanDialog';

const db = createSeedDatabase();
const buckets = db.buckets.filter((b) => b.userId === db.users[0]!.id);

function renderDialog() {
  const onClose = vi.fn();
  render(
    <QueryClientProvider client={new QueryClient()}>
      <NewLoanDialog open onClose={onClose} buckets={buckets} currency="PKR" />
    </QueryClientProvider>,
  );
  return onClose;
}

describe('NewLoanDialog', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    useAuthStore.setState({ user: db.users[0]! });
  });

  it('shows an error beside each missing field and saves nothing', async () => {
    const createLoan = vi.spyOn(apiClient, 'createLoan');
    renderDialog();
    await userEvent.click(screen.getByRole('button', { name: 'Save loan' }));

    expect(await screen.findByText('Enter an amount.')).toBeInTheDocument();
    expect(screen.getByLabelText('Amount')).toBeInvalid();
    expect(screen.getByLabelText('Who did you lend to?')).toHaveAccessibleDescription(
      'Enter the person’s name.',
    );
    expect(createLoan).not.toHaveBeenCalled();
  });

  it('saves a valid loan in minor units and closes', async () => {
    const createLoan = vi.spyOn(apiClient, 'createLoan').mockResolvedValue(db.loans[0]!);
    const onClose = renderDialog();
    await userEvent.click(screen.getByRole('radio', { name: 'I borrowed' }));
    await userEvent.type(screen.getByLabelText('Amount'), '1,500.50');
    await userEvent.type(screen.getByLabelText('Who did you borrow from?'), 'Sara');
    await userEvent.click(screen.getByRole('radio', { name: 'Fun' }));
    await userEvent.click(screen.getByRole('button', { name: 'Save loan' }));

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(createLoan).toHaveBeenCalledWith(db.users[0]!.id, {
      direction: LoanDirection.BORROWED,
      person: 'Sara',
      principalMinor: 150050,
      bucketId: buckets.find((b) => b.name === 'Fun')!.id,
      note: '',
    });
  });
});
