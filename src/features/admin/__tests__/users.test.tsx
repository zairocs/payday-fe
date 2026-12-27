import { beforeEach, expect, it, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { BucketType } from '@/domain';
import { apiClient } from '@/lib/api/client';
import { useAuthStore } from '@/store/authStore';
import { admin, allocations, dashboard, month, user } from '@/test/fixtures';
import { AdminUserDetailPage } from '@/features/admin/AdminUserDetailPage';
import { AdminUsersPage } from '@/features/admin/AdminUsersPage';

/** The account as the server holds it, so a change shows once the screen reloads it. */
let stored = user;
const spent = (id: string) =>
  dashboard.expenses.filter((e) => e.bucketId === id).reduce((sum, e) => sum + e.amountMinor, 0);

beforeEach(() => {
  stored = user;
  vi.restoreAllMocks();
  useAuthStore.setState({ user: admin });
  vi.spyOn(apiClient, 'listAdminUsers').mockImplementation(async () => ({
    items: [stored],
    page: 1,
    limit: 10,
    total: 1,
    totalPages: 1,
  }));
  vi.spyOn(apiClient, 'getAdminUserDetail').mockImplementation(async () => ({
    user: stored,
    month,
    buckets: allocations.map((a) => ({
      id: a.bucketId,
      name: a.bucketName,
      percentage: a.percentage,
      locked: a.bucketType === BucketType.LOCKED,
      transferred: a.transferred,
      allocatedMinor: a.allocatedMinor,
      spentMinor: spent(a.bucketId),
      remainingMinor: a.allocatedMinor - spent(a.bucketId),
    })),
    sessions: [],
    activity: [],
    counts: { buckets: 7, expenses: 3, loans: 1, sinkingFunds: 1 },
  }));
});

function open(path: string) {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/admin/users" element={<AdminUsersPage />} />
          <Route path="/admin/users/:userId" element={<AdminUserDetailPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}
const openMenu = async (name: string) =>
  userEvent.click((await screen.findAllByRole('button', { name: `Actions for ${name}` }))[0]!);
const choose = (name: string) => userEvent.click(screen.getByRole('menuitem', { name }));
const items = () => screen.getAllByRole('menuitem').map((i) => i.textContent);

it('offers every action for others', async () => {
  open('/admin/users');
  await openMenu(user.name);
  expect(items()).toEqual(['View', 'Edit', 'Block', 'Delete']);
});

it('offers only Edit on your own page', async () => {
  useAuthStore.setState({ user: { ...admin, id: user.id } });
  open(`/admin/users/${user.id}`);
  await openMenu(user.name);
  expect(items()).toEqual(['Edit']);
});

it('says so when nobody else has an account', async () => {
  vi.mocked(apiClient.listAdminUsers).mockResolvedValue({
    items: [],
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0,
  });
  open('/admin/users');
  expect(await screen.findByText('No other users yet')).toBeInTheDocument();
});

it('deletes only after confirming', async () => {
  const remove = vi.spyOn(apiClient, 'softDeleteUser').mockResolvedValue();
  open('/admin/users');
  await openMenu(user.name);
  await choose('Delete');
  expect(remove).not.toHaveBeenCalled();
  await userEvent.click(await screen.findByRole('button', { name: 'Delete user' }));
  await waitFor(() => expect(remove).toHaveBeenCalledWith(user.id, 'Deleted by admin'));
});

it('shows salary and bucket totals on their page, without individual expenses', async () => {
  open('/admin/users');
  await openMenu(user.name);
  await choose('View');
  expect(await screen.findByRole('heading', { level: 1, name: user.name })).toBeInTheDocument();
  expect(screen.getByLabelText('This month')).toHaveTextContent(
    /Salary.*5,000\.00.*Set aside.*2,750\.00.*Spent.*255\.00.*Safe to spend.*1,995\.00/,
  );
  const living = within(screen.getByRole('table', { name: 'Buckets' })).getByRole('row', {
    name: /Living/,
  });
  expect(living).toHaveTextContent('30%1,500.00213.001,287.00');
  expect(screen.queryByText(/groceries/)).not.toBeInTheDocument();
});

it('shows a taken email beside the field, then saves', async () => {
  const update = vi
    .spyOn(apiClient, 'updateAdminUser')
    .mockRejectedValueOnce(new Error('Another account already uses this email.'))
    .mockImplementation(async (_id, input) => (stored = { ...stored, ...input }));
  open(`/admin/users/${user.id}`);
  await openMenu(user.name);
  await choose('Edit');
  const name = await screen.findByLabelText('Name');
  const email = screen.getByLabelText('Email');
  await userEvent.clear(name);
  await userEvent.type(name, 'Alex Khan');
  await userEvent.clear(email);
  await userEvent.type(email, admin.email);
  await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));
  expect(await screen.findByText('Another account already uses this email.')).toBeInTheDocument();

  await userEvent.clear(email);
  await userEvent.type(email, 'Alex@Example.com');
  await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));
  expect(await screen.findByRole('heading', { level: 1, name: 'Alex Khan' })).toBeInTheDocument();
  expect(update).toHaveBeenLastCalledWith(user.id, {
    name: 'Alex Khan',
    email: expect.stringMatching(/^alex@example\.com$/i),
  });
});
