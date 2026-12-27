import { beforeEach, expect, it } from 'vitest';
import { calculateSafeToSpendMinor } from '@/domain';
import { apiClient } from '@/lib/api/client';
import { resetMockDb } from '@/lib/api/mockDb';

let userId: string;
const dash = () => apiClient.getDashboard(userId);
const amounts = async () =>
  Object.fromEntries((await dash()).allocations.map((a) => [a.bucketName, a.allocatedMinor]));
const id = async (name: string) => (await dash()).buckets.find((b) => b.name === name)!.id;
const start = (carryOverTo?: string) =>
  apiClient.startSalaryMonth(userId, { incomeMinor: 500_000, carryOverTo }, crypto.randomUUID());

beforeEach(async () => {
  resetMockDb();
  userId = (await apiClient.login('user@payday.demo', 'x')).user.id;
});

it('adds what was left to spend to the chosen locked bucket, still to be moved', async () => {
  const before = await dash();
  const left = calculateSafeToSpendMinor(before.allocations, before.expenses);
  expect(left).toBe(199_500);
  const month = await start(await id('Investing'));
  expect(month).toMatchObject({ incomeMinor: 500_000, carriedOverMinor: left });
  expect(await amounts()).toMatchObject({ Investing: 150_000 + left, Living: 150_000 });
  const investing = (await dash()).allocations.find((a) => a.bucketName === 'Investing')!;
  expect(investing.transferred).toBe(false);
});

it('keeps the carried money when the split changes', async () => {
  await start(await id('Investing'));
  const { buckets } = await dash();
  await apiClient.updateBuckets(userId, buckets);
  expect(await amounts()).toMatchObject({ Investing: 349_500 });
});

it('carries nothing unless asked, or when nothing is left', async () => {
  const month = await start();
  expect(month.carriedOverMinor).toBe(0);
  expect(await amounts()).toMatchObject({ Investing: 150_000 });
  await apiClient.addExpense(
    userId,
    { bucketId: await id('Living'), amountMinor: 300_000, note: 'x' },
    'k',
  );
  await start(await id('Investing'));
  expect(await amounts()).toMatchObject({ Investing: 150_000 });
});

it('only goes to a locked bucket, and the old month stays open if refused', async () => {
  const before = (await dash()).activeMonth!.id;
  await expect(start(await id('Fun'))).rejects.toThrow('locked bucket');
  expect((await dash()).activeMonth!.id).toBe(before);
});
