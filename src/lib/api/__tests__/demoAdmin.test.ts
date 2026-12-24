import { beforeEach, expect, it } from 'vitest';
import { apiClient } from '@/lib/api/client';
import { loadMockDb, resetMockDb, saveMockDb } from '@/lib/api/mockDb';

const dashboard = async (email: string) => {
  const { user } = await apiClient.login(email, 'x');
  return apiClient.getDashboard(user.id);
};
const split = (data: Awaited<ReturnType<typeof dashboard>>) =>
  data.allocations.map((a) => [a.bucketName, a.bucketType, a.percentage, a.allocatedMinor]);

beforeEach(() => resetMockDb());

it('starts the demo admin with the demo user’s buckets', async () => {
  const user = await dashboard('user@payday.demo');
  const admin = await dashboard('admin@payday.demo');
  expect(admin.buckets).toHaveLength(7);
  expect(split(admin)).toEqual(split(user));
  expect(admin.expenses).toEqual([]);
});

it('adds them once to data saved earlier, and leaves the rest alone', async () => {
  const db = loadMockDb();
  const adminId = db.users.find((u) => u.email === 'admin@payday.demo')!.id;
  db.buckets = db.buckets.filter((b) => b.userId !== adminId);
  db.allocations = db.allocations.filter((a) => a.userId !== adminId);
  // A salary recorded while there were no buckets to split it across.
  db.budgetMonths.find((m) => m.userId === adminId)!.incomeMinor = 900_000;
  const others = JSON.stringify(db.buckets);
  saveMockDb(db);

  const admin = await dashboard('admin@payday.demo');
  expect(admin.buckets).toHaveLength(7);
  expect(admin.allocations.reduce((sum, a) => sum + a.allocatedMinor, 0)).toBe(900_000);

  const after = loadMockDb();
  expect(JSON.stringify(after.buckets.filter((b) => b.userId !== adminId))).toBe(others);
  expect(after.buckets.filter((b) => b.userId === adminId)).toHaveLength(7);
});
