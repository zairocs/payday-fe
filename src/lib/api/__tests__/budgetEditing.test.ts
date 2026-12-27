import { beforeEach, describe, expect, it } from 'vitest';
import { BucketType, WaitItemStatus, getMonthKey, type Bucket } from '@/domain';
import { apiClient } from '@/lib/api/client';
import { loadMockDb, resetMockDb, saveMockDb } from '@/lib/api/mockDb';

let userId: string;
const db = () => loadMockDb();
const dash = () => apiClient.getDashboard(userId);
const bucket = async (name: string) => (await dash()).buckets.find((b) => b.name === name)!;
const allocated = async (id: string) =>
  (await dash()).allocations.find((a) => a.bucketId === id)?.allocatedMinor;
const totalAllocated = async () =>
  (await dash()).allocations.reduce((sum, a) => sum + a.allocatedMinor, 0);

beforeEach(async () => {
  resetMockDb();
  userId = (await apiClient.login('user@payday.demo', 'x')).user.id;
});

describe('expenses', () => {
  it('can be edited', async () => {
    const fun = await bucket('Fun');
    const expense = (await dash()).expenses.find((e) => e.bucketId !== fun.id)!;
    await apiClient.updateExpense(userId, expense.id, {
      amountMinor: 999,
      bucketId: fun.id,
      note: ' Books ',
    });
    expect(db().expenses.find((e) => e.id === expense.id)).toMatchObject({
      amountMinor: 999,
      bucketId: fun.id,
      note: 'Books',
    });
  });

  it('can be deleted', async () => {
    const { expenses } = await dash();
    await apiClient.deleteExpense(userId, expenses[0]!.id);
    expect((await dash()).expenses).toHaveLength(expenses.length - 1);
  });

  it('marks the bill unpaid when its payment is deleted', async () => {
    const bill = db().recurring[1]!;
    const month = getMonthKey(new Date());
    const paid = await apiClient.payRecurring(userId, bill.id, month, 'k');
    await apiClient.deleteExpense(userId, paid.id);
    expect(db().recurring[1]!.lastLoggedMonthKey).toBeNull();
    await apiClient.payRecurring(userId, bill.id, month, 'k2');
  });

  it('puts a bought item back in the wait queue', async () => {
    const next = db();
    next.waitQueue[0]!.waitUntil = new Date(Date.now() - 1000).toISOString();
    saveMockDb(next);
    await apiClient.resolveWaitItem(userId, next.waitQueue[0]!.id, 'BUY');
    await apiClient.deleteExpense(userId, db().expenses[0]!.id);
    expect(db().waitQueue[0]).toMatchObject({ status: WaitItemStatus.WAITING, resolvedAt: null });
  });

  it('takes a deleted contribution back out of its fund, and won’t edit one', async () => {
    await apiClient.addSinkingContribution(userId, db().sinkingFunds[0]!.id, 10_000);
    const entry = db().expenses[0]!;
    await expect(
      apiClient.updateExpense(userId, entry.id, { ...entry, amountMinor: 1 }),
    ).rejects.toThrow('sinking fund');
    await apiClient.deleteExpense(userId, entry.id);
    expect(db().sinkingFunds[0]).toMatchObject({ savedMinor: 60_000, contributedMinor: 0 });
  });

  it('leaves loan entries to the loans page', async () => {
    await apiClient.repayLoan(userId, db().loans[0]!.id, 100, 'k');
    const entry = db().expenses[0]!;
    await expect(apiClient.deleteExpense(userId, entry.id)).rejects.toThrow('loan');
    await expect(apiClient.updateExpense(userId, entry.id, entry)).rejects.toThrow('loan');
  });
});

describe('buckets', () => {
  const edit = (buckets: Bucket[], moves?: Record<string, string>) =>
    apiClient.updateBuckets(userId, buckets, moves);

  it('renames, adds and changes type, keeping ids and all of the salary', async () => {
    const { buckets, activeMonth } = await dash();
    const [living, investing] = buckets;
    const next = buckets.map((b) =>
      b.id === living!.id
        ? { ...b, name: 'Home', percentage: b.percentage - 5 }
        : b.id === investing!.id
          ? { ...b, type: BucketType.SPEND }
          : b,
    );
    await edit([...next, { ...living!, id: 'pets', name: 'Pets', percentage: 5 }]);
    const after = await dash();
    expect(after.buckets.map((b) => b.name)).toEqual([
      'Home',
      ...buckets.slice(1).map((b) => b.name),
      'Pets',
    ]);
    expect(after.allocations.find((a) => a.bucketId === living!.id)!.bucketName).toBe('Home');
    expect(after.allocations.find((a) => a.bucketId === investing!.id)!.bucketType).toBe('SPEND');
    expect(await allocated('pets')).toBe(25_000);
    expect(await totalAllocated()).toBe(activeMonth!.incomeMinor);
    expect(new Set(db().buckets.map((b) => b.id)).size).toBe(db().buckets.length);
  });

  it('asks where a removed bucket’s money goes, then moves everything there', async () => {
    const fun = await bucket('Fun');
    const living = await bucket('Living');
    const learning = await bucket('Learning');
    await apiClient.transferBetweenSpendBuckets(
      userId,
      { fromBucketId: learning.id, toBucketId: fun.id, amountMinor: 1_000, reason: 'Gift' },
      'k',
    );
    const next = (await dash()).buckets
      .filter((b) => b.id !== fun.id)
      .map((b) => (b.id === living.id ? { ...b, percentage: b.percentage + fun.percentage } : b));
    await expect(edit(next)).rejects.toThrow('Choose where');
    expect((await dash()).buckets).toHaveLength(7);

    await edit(next, { [fun.id]: living.id });
    const { expenses, activeMonth } = await dash();
    expect(expenses.some((e) => e.bucketId === fun.id)).toBe(false);
    expect(db().waitQueue.some((w) => w.bucketId === fun.id)).toBe(false);
    expect(await allocated(fun.id)).toBeUndefined();
    expect(await allocated(living.id)).toBe(150_000 + 40_000 + 1_000);
    expect(await totalAllocated()).toBe(activeMonth!.incomeMinor);
  });

  it('needs a spend bucket', async () => {
    const { buckets } = await dash();
    await expect(edit(buckets.map((b) => ({ ...b, type: BucketType.LOCKED })))).rejects.toThrow(
      'at least one spend bucket',
    );
  });
});

it('won’t move more than a bucket has left', async () => {
  const [from, to] = [await bucket('Fun'), await bucket('Living')];
  const move = (amountMinor: number, key: string) =>
    apiClient.transferBetweenSpendBuckets(
      userId,
      { fromBucketId: from.id, toBucketId: to.id, amountMinor, reason: 'Groceries' },
      key,
    );
  await expect(move(35_801, 'a')).rejects.toThrow('left in Fun');
  await move(35_800, 'b');
  expect(await allocated(from.id)).toBe(4_200);
});
