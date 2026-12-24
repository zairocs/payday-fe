import { beforeEach, expect, it } from 'vitest';
import { apiClient } from '@/lib/api/client';
import { loadMockDb, resetMockDb, saveMockDb } from '@/lib/api/mockDb';

let userId: string;
const split = async () =>
  (await apiClient.getDashboard(userId)).buckets.map((b) => ({
    bucketId: b.id,
    percentage: b.percentage,
  }));

beforeEach(async () => {
  resetMockDb();
  userId = (await apiClient.login('user@payday.demo', 'x')).user.id;
});

it('changes this month and future salaries, using all of the salary', async () => {
  const next = await split();
  next[0]!.percentage += 5.555;
  next[1]!.percentage -= 5.555;
  await apiClient.updateSplit(userId, next);

  const { activeMonth, allocations } = await apiClient.getDashboard(userId);
  expect(await split()).toEqual(next);
  expect(allocations.reduce((sum, a) => sum + a.allocatedMinor, 0)).toBe(activeMonth!.incomeMinor);
  expect(allocations.find((a) => a.bucketId === next[0]!.bucketId)!.percentage).toBe(
    next[0]!.percentage,
  );
});

it('keeps money already moved between buckets', async () => {
  const db = loadMockDb();
  const [a, b] = db.allocations.filter((x) => x.userId === userId);
  const start = a!.allocatedMinor;
  a!.allocatedMinor -= 1000;
  b!.allocatedMinor += 1000;
  saveMockDb(db);

  await apiClient.updateSplit(userId, await split());
  const { allocations } = await apiClient.getDashboard(userId);
  expect(allocations.find((x) => x.id === a!.id)!.allocatedMinor).toBe(start - 1000);
});

it('refuses a split that isn’t 100% or misses a bucket', async () => {
  const next = await split();
  await expect(apiClient.updateSplit(userId, next.slice(1))).rejects.toThrow();
  next[0]!.percentage += 1;
  await expect(apiClient.updateSplit(userId, next)).rejects.toThrow('100%');
});
