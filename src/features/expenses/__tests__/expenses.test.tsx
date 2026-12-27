import { beforeEach, expect, it } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { loadMockDb, resetMockDb } from '@/lib/api/mockDb';
import { useAuthStore } from '@/store/authStore';
import { QuickAddSheet } from '@/components/QuickAddSheet';
import { ExpensesPage } from '@/features/expenses/ExpensesPage';

function show(page: React.ReactNode, waitThresholdMinor = 500_000) {
  useAuthStore.setState({ user: { ...loadMockDb().users[0]!, waitThresholdMinor } });
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>{page}</MemoryRouter>
    </QueryClientProvider>,
  );
}
const rows = () => within(screen.getByRole('table')).getAllByRole('row').length - 1;

beforeEach(() => void resetMockDb());

it('shows what every bucket has left, and what this expense would leave', async () => {
  show(<QuickAddSheet open onClose={() => {}} />);
  expect(await screen.findByRole('radio', { name: /Living.*1,287\.00 left/ })).toBeChecked();
  expect(screen.getAllByRole('radio', { name: /left$/ })).toHaveLength(7);
  await userEvent.type(screen.getByLabelText('Amount'), '287');
  expect(screen.getByText(/Living will have PKR\s1,000\.00 left/)).toBeInTheDocument();
  await userEvent.click(screen.getByRole('radio', { name: /Charity/ }));
  expect(screen.getByText(/puts Charity PKR\s137\.00 over budget/)).toBeInTheDocument();
});

it('offers the wait queue only from the chosen amount up', async () => {
  show(<QuickAddSheet open onClose={() => {}} />, 10_000);
  await screen.findByRole('radio', { name: /Living/ });
  const offer = { name: 'Add to wait queue instead' };
  await userEvent.type(screen.getByLabelText('Amount'), '99');
  expect(screen.queryByRole('button', offer)).not.toBeInTheDocument();
  await userEvent.type(screen.getByLabelText('Amount'), '.99{Backspace}{Backspace}{Backspace}9');
  await userEvent.click(screen.getByRole('button', offer));
  expect(await screen.findByText('Enter what you want to buy.')).toBeInTheDocument();
  await userEvent.type(screen.getByLabelText(/Note/), 'Lamp');
  await userEvent.click(screen.getByRole('button', offer));
  await waitFor(() =>
    expect(loadMockDb().waitQueue[0]).toMatchObject({ name: 'Lamp', priceMinor: 99_900 }),
  );
  expect(loadMockDb().expenses).toHaveLength(3);
});

it('searches, edits and deletes', async () => {
  show(<ExpensesPage />);
  await userEvent.type(await screen.findByLabelText('Search expenses'), 'cinema');
  expect(rows()).toBe(1);

  await userEvent.click(screen.getAllByRole('button', { name: /^Edit Cinema/ })[0]!);
  const amount = await screen.findByLabelText('Amount');
  // Its own 42.00 is added back, so Fun shows its full 400.00.
  expect(await screen.findByRole('radio', { name: /Fun.*400\.00 left/ })).toBeChecked();
  await userEvent.clear(amount);
  await userEvent.type(amount, '50');
  await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));
  await waitFor(() => expect(screen.getByRole('table')).toHaveTextContent('50.00'));

  await userEvent.click(screen.getAllByRole('button', { name: /^Delete Cinema/ })[0]!);
  await userEvent.click(screen.getByRole('button', { name: 'Delete expense' }));
  expect(await screen.findByText('No expenses match')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Show all expenses' }));
  expect(rows()).toBe(2);
});
