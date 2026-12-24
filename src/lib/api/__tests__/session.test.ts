import { beforeEach, expect, it } from 'vitest';
import { apiClient } from '@/lib/api/client';
import { loadMockDb, resetMockDb } from '@/lib/api/mockDb';
import { tokenStore } from '@/lib/api/tokenStore';

const USER = 'user@payday.demo';

beforeEach(async () => {
  resetMockDb();
  await apiClient.logout();
});

it('restores the signed-in account after a refresh, until they sign out', async () => {
  expect(apiClient.restoreSession()).toBeNull();
  const { user } = await apiClient.login(USER, 'x');
  tokenStore.clear(); // A refresh empties memory.
  expect(apiClient.restoreSession()).toEqual(user);
  expect(tokenStore.get()).not.toBeNull();
  await apiClient.logout();
  expect(apiClient.restoreSession()).toBeNull();
});

it('keeps a new account signed in', async () => {
  const { user } = await apiClient.register({ name: 'Sara', email: 'sara@x.com', password: 'x' });
  expect(apiClient.restoreSession()?.id).toBe(user.id);
});

it('does not restore an account that was blocked or deleted', async () => {
  const admin = loadMockDb().users[1]!;
  const { user } = await apiClient.login(USER, 'x');
  await apiClient.setUserBlocked(admin, user.id, true, 'Test');
  expect(apiClient.restoreSession()).toBeNull();

  await apiClient.setUserBlocked(admin, user.id, false, 'Test');
  await apiClient.login(USER, 'x');
  await apiClient.softDeleteUser(admin, user.id, 'Test');
  expect(apiClient.restoreSession()).toBeNull();
});

it('signs out when the demo data is reloaded', async () => {
  await apiClient.login(USER, 'x');
  apiClient.resetDemoData();
  expect(apiClient.restoreSession()).toBeNull();
});
