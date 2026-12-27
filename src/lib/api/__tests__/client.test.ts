import { beforeEach, expect, it, vi } from 'vitest';
import { apiClient } from '@/lib/api/client';
import { tokenStore } from '@/lib/api/tokenStore';
import { useAuthStore } from '@/store/authStore';
import { user } from '@/test/fixtures';

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });
const fetch = vi.fn<typeof globalThis.fetch>();
const calls = () => fetch.mock.calls.map(([url, init]) => `${init?.method} ${url}`);
const headers = (call: number) => fetch.mock.calls[call]![1]!.headers as Record<string, string>;

beforeEach(() => {
  fetch.mockReset();
  vi.stubGlobal('fetch', fetch);
  tokenStore.set('old');
  useAuthStore.setState({ user });
});

it('sends the token, the cookie and the idempotency key', async () => {
  fetch.mockResolvedValue(json(201, { id: 'e' }));
  await apiClient.addExpense({ bucketId: 'b', amountMinor: 5, note: '' }, 'key-1');
  expect(calls()).toEqual(['POST /api/v1/expenses']);
  expect(headers(0)).toMatchObject({ Authorization: 'Bearer old', 'Idempotency-Key': 'key-1' });
  expect(fetch.mock.calls[0]![1]).toMatchObject({ credentials: 'include' });
});

it('renews an expired token once for requests made together, then repeats them', async () => {
  fetch.mockImplementation(async (url, init) => {
    if (String(url).endsWith('/auth/refresh')) return json(200, { accessToken: 'new', user });
    const { Authorization } = init!.headers as Record<string, string>;
    return Authorization === 'Bearer new' ? json(200, []) : json(401, { title: 'x', status: 401 });
  });
  await expect(Promise.all([apiClient.listLoans(), apiClient.getBuckets()])).resolves.toEqual([
    [],
    [],
  ]);
  expect(calls().filter((c) => c.endsWith('/auth/refresh'))).toHaveLength(1);
});

it('signs out when the session is over, but not when the server is down', async () => {
  fetch.mockRejectedValue(new TypeError('Failed to fetch'));
  await expect(apiClient.listLoans()).rejects.toThrow(/can’t be reached/);
  expect(useAuthStore.getState().user).toEqual(user);

  fetch.mockImplementation(async () => json(401, { title: 'Sign in again', status: 401 }));
  await expect(apiClient.listLoans()).rejects.toThrow('Sign in again');
  expect(useAuthStore.getState().user).toBeNull();
  expect(tokenStore.get()).toBeNull();
});

it('shows the server’s explanation, and a plain message for anything else', async () => {
  fetch.mockResolvedValueOnce(json(409, { title: 'Bill already paid', status: 409 }));
  await expect(apiClient.payRecurring('b', 'k')).rejects.toThrow('Bill already paid');
  fetch.mockResolvedValueOnce(new Response('<html>', { status: 502 }));
  await expect(apiClient.listLoans()).rejects.toThrow(/went wrong on our side/);
});

it('leaves empty filters out of the address', async () => {
  fetch.mockResolvedValue(json(200, { items: [] }));
  await apiClient.listAdminUsers({ page: 2, limit: 10, search: '', status: undefined });
  expect(calls()).toEqual(['GET /api/v1/admin/users?page=2&limit=10']);
});
