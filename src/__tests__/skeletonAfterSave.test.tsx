import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { apiClient } from '@/lib/api/client';
import { refreshBudget } from '@/lib/api/refreshBudget';
import { refreshAdminData } from '@/features/admin/refresh';
import { AdminUsersPage } from '@/features/admin/AdminUsersPage';
import { DashboardPage } from '@/features/dashboard/DashboardPage';
import { RecurringPage } from '@/features/recurring/RecurringPage';
import { useAuthStore } from '@/store/authStore';
import { admin, bill, buckets, dashboard, fund, loan, user, waitItem } from '@/test/fixtures';

/** Answers at once the first time, then waits for `finish`, like a slow reload. */
function slowReload<T>(value: T) {
  let finish = () => {};
  const mock = vi
    .fn<() => Promise<T>>()
    .mockImplementationOnce(async () => value)
    .mockImplementation(() => new Promise((resolve) => (finish = () => resolve(value))));
  return { mock, finish: () => act(async () => finish()) };
}

let client: QueryClient;
function show(page: React.ReactElement) {
  client = new QueryClient();
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>{page}</MemoryRouter>
    </QueryClientProvider>,
  );
}
const skeleton = (name: string) => screen.queryByRole('status', { name });

beforeEach(() => {
  useAuthStore.setState({ user });
  vi.spyOn(apiClient, 'getBuckets').mockResolvedValue(buckets);
  vi.spyOn(apiClient, 'listRecurring').mockResolvedValue([bill]);
  vi.spyOn(apiClient, 'listWaitItems').mockResolvedValue([waitItem]);
  vi.spyOn(apiClient, 'listSinkingFunds').mockResolvedValue([fund]);
  vi.spyOn(apiClient, 'listLoans').mockResolvedValue([loan]);
});
afterEach(() => vi.restoreAllMocks());

it('shows the dashboard skeleton after a save, until the new figures arrive', async () => {
  const reload = slowReload(dashboard);
  vi.spyOn(apiClient, 'getDashboard').mockImplementation(reload.mock);
  show(<DashboardPage />);
  await screen.findAllByText('Spend buckets');

  act(() => refreshBudget(client, user.id));
  await waitFor(() => expect(skeleton('Loading dashboard')).toBeInTheDocument());
  expect(reload.mock).toHaveBeenCalledTimes(2);
  await reload.finish();
  expect((await screen.findAllByText('Spend buckets')).length).toBeGreaterThan(0);
});

it('shows the bills skeleton after a delete, and doesn’t ask again', async () => {
  const reload = slowReload([bill]);
  vi.spyOn(apiClient, 'listRecurring').mockImplementation(reload.mock);
  const remove = vi.spyOn(apiClient, 'deleteRecurring').mockResolvedValue(undefined);
  show(<RecurringPage />);
  fireEvent.click((await screen.findAllByRole('button', { name: /^Delete/ }))[0]!);
  const dialog = await screen.findByRole('alertdialog').catch(() => screen.getByRole('dialog'));
  fireEvent.click(
    [...dialog.querySelectorAll('button')].find((b) => /Delete/.test(b.textContent ?? ''))!,
  );
  await waitFor(() => expect(remove).toHaveBeenCalledOnce());
  await waitFor(() => expect(skeleton('Loading bills')).toBeInTheDocument());
  await reload.finish();
  await waitFor(() => expect(skeleton('Loading bills')).not.toBeInTheDocument());
  expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

it('shows the users skeleton after an account changes', async () => {
  useAuthStore.setState({ user: admin });
  const reload = slowReload({ items: [user], total: 1, page: 1, limit: 25, totalPages: 1 });
  vi.spyOn(apiClient, 'listAdminUsers').mockImplementation(reload.mock as never);
  show(<AdminUsersPage />);
  await screen.findAllByText(user.email);

  act(() => refreshAdminData(client));
  await waitFor(() => expect(skeleton('Loading users')).toBeInTheDocument());
  await reload.finish();
  expect((await screen.findAllByText(user.email)).length).toBeGreaterThan(0);
});
