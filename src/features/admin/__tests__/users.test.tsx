import { beforeEach, expect, it } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AuditAction, UserStatus, type User } from '@/domain';
import { loadMockDb, resetMockDb } from '@/lib/api/mockDb';
import { useAuthStore } from '@/store/authStore';
import { AdminUserDetailPage } from '@/features/admin/AdminUserDetailPage';
import { AdminUsersPage } from '@/features/admin/AdminUsersPage';

let user: User;
let admin: User;

beforeEach(() => {
  [user, admin] = resetMockDb().users as [User, User];
  useAuthStore.setState({ user: admin });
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
const stored = () => loadMockDb().users.find((u) => u.id === user.id)!;

it('offers every action for others, but not block or delete for yourself', async () => {
  open('/admin/users');
  await openMenu(user.name);
  expect(items()).toEqual(['View', 'Edit', 'Block', 'Delete']);
  await userEvent.keyboard('{Escape}');
  await openMenu(admin.name);
  expect(items()).toEqual(['View', 'Edit']);
});

it('deletes only after confirming', async () => {
  open('/admin/users');
  await openMenu(user.name);
  await choose('Delete');
  expect(stored().deletedAt).toBeNull();
  await userEvent.click(await screen.findByRole('button', { name: 'Delete user' }));
  await waitFor(() => expect(stored().status).toBe(UserStatus.DELETED));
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

it('saves a new name and email, and logs what changed', async () => {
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
  expect(stored().name).toBe(user.name);

  await userEvent.clear(email);
  await userEvent.type(email, 'Alex@Example.com');
  await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));
  expect(await screen.findByRole('heading', { level: 1, name: 'Alex Khan' })).toBeInTheDocument();
  expect(stored()).toMatchObject({ name: 'Alex Khan', email: 'alex@example.com' });
  expect(loadMockDb().auditLogs[0]).toMatchObject({
    action: AuditAction.USER_UPDATED,
    actorId: admin.id,
    reason: 'Changed name and email',
  });
});
