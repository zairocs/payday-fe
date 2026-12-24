import { beforeEach, describe, expect, it } from 'vitest';
import { apiClient } from '@/lib/api/client';
import { loadMockDb, resetMockDb } from '@/lib/api/mockDb';

describe('recurring bills', () => {
  let userId: string;
  let billId: string;
  const bill = () => loadMockDb().recurring.find((r) => r.id === billId)!;
  const payments = () => loadMockDb().expenses.filter((e) => e.relatedRecurringId === billId);

  beforeEach(async () => {
    resetMockDb();
    userId = (await apiClient.login('user@payday.demo', 'x')).user.id;
    const { buckets } = await apiClient.getDashboard(userId);
    billId = (
      await apiClient.createRecurring(userId, {
        name: 'Rent',
        amountMinor: 100_00,
        dayOfMonth: 15,
        bucketId: buckets[0]!.id,
      })
    ).id;
  });

  it('logs the expense and marks the bill paid', async () => {
    const expense = await apiClient.payRecurring(userId, billId, '2027-01', 'key-1');
    expect(expense).toMatchObject({ amountMinor: 100_00, note: 'Recurring: Rent' });
    expect(bill().lastLoggedMonthKey).toBe('2027-01');
    expect(payments()).toHaveLength(1);
  });

  it('refuses a second payment in the same month', async () => {
    await apiClient.payRecurring(userId, billId, '2027-01', 'key-1');
    await expect(apiClient.payRecurring(userId, billId, '2027-01', 'key-2')).rejects.toThrow(
      'already paid this month',
    );
    expect(payments()).toHaveLength(1);
  });

  it('returns the first payment when the same request is retried', async () => {
    const first = await apiClient.payRecurring(userId, billId, '2027-01', 'key-1');
    const retry = await apiClient.payRecurring(userId, billId, '2027-01', 'key-1');
    expect(retry.id).toBe(first.id);
    expect(payments()).toHaveLength(1);
  });

  it('can be paid again the next month', async () => {
    await apiClient.payRecurring(userId, billId, '2027-01', 'key-1');
    await apiClient.payRecurring(userId, billId, '2027-02', 'key-2');
    expect(payments()).toHaveLength(2);
  });

  it('keeps the chosen due day, and lets it be edited', async () => {
    expect(bill().dayOfMonth).toBe(15);
    await apiClient.updateRecurring(userId, billId, {
      name: 'Rent',
      amountMinor: 100_00,
      dayOfMonth: 3,
      bucketId: bill().bucketId,
    });
    expect(bill().dayOfMonth).toBe(3);
  });
});
