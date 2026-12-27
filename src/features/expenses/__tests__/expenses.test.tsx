import { beforeEach, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { apiClient } from '@/lib/api/client';
import { useAuthStore } from '@/store/authStore';
import { dashboard, user, waitItem } from '@/test/fixtures';
import { QuickAddSheet } from '@/components/QuickAddSheet';
import { ExpensesPage } from '@/features/expenses/ExpensesPage';

function show(page: React.ReactNode, waitThresholdMinor = 500_000) {
  useAuthStore.setState({ user: { ...user, waitThresholdMinor } });
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>{page}</MemoryRouter>
    </QueryClientProvider>,
  );
}
const rows = () => within(screen.getByRole('table')).getAllByRole('row').length - 1;

/** What the server holds, so a change shows once the screen reloads it. */
let saved = dashboard.expenses;
beforeEach(() => {
  saved = dashboard.expenses;
  vi.restoreAllMocks();
  vi.spyOn(apiClient, 'getDashboard').mockImplementation(async () => ({
    ...dashboard,
    expenses: saved,
  }));
});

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
  const create = vi.spyOn(apiClient, 'createWaitItem').mockResolvedValue(waitItem);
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
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'Lamp', priceMinor: 99_900 }),
    ),
  );
});

it('searches, edits and deletes', async () => {
  vi.spyOn(apiClient, 'updateExpense').mockImplementation(async (id, input) => {
    saved = saved.map((e) => (e.id === id ? { ...e, ...input } : e));
    return saved.find((e) => e.id === id)!;
  });
  vi.spyOn(apiClient, 'deleteExpense').mockImplementation(async (id) => {
    saved = saved.filter((e) => e.id !== id);
  });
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
