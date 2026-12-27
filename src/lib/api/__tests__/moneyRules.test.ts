import { beforeEach, describe, expect, it } from 'vitest';
import { LoanDirection, LoanStatus, WaitItemStatus, getMonthKey } from '@/domain';
import { apiClient } from '@/lib/api/client';
import { loadMockDb, resetMockDb, saveMockDb } from '@/lib/api/mockDb';

let userId: string;
const db = () => loadMockDb();
const loan = () => db().loans[0]!;
const fund = () => db().sinkingFunds[0]!;
const waiting = () => db().waitQueue[0]!;

function endMonth() {
  const next = db();
  next.budgetMonths.forEach((m) => (m.isActive = false));
  saveMockDb(next);
}
function finishWait() {
  const next = db();
  next.waitQueue[0]!.waitUntil = new Date(Date.now() - 1000).toISOString();
  saveMockDb(next);
}

beforeEach(async () => {
  resetMockDb();
  userId = (await apiClient.login('user@payday.demo', 'x')).user.id;
});

describe('loans', () => {
  it('refuses a repayment above the balance and changes nothing', async () => {
    await expect(apiClient.repayLoan(userId, loan().id, 10_001, 'k')).rejects.toThrow(
      /more than the PKR\s100\.00 left/,
    );
    expect(loan().repaidMinor).toBe(5_000);
    expect(db().loanRepayments).toHaveLength(0);
  });

  it('settles when the exact balance is repaid', async () => {
    await apiClient.repayLoan(userId, loan().id, 10_000, 'k');
    expect(loan().status).toBe(LoanStatus.SETTLED);
    expect(db().expenses[0]).toMatchObject({ amountMinor: -10_000, relatedLoanId: loan().id });
  });

  it('needs a budget month to lend or repay, but not to borrow', async () => {
    endMonth();
    const input = { person: 'Sara', principalMinor: 100, bucketId: loan().bucketId, note: '' };
    await expect(
      apiClient.createLoan(userId, { ...input, direction: LoanDirection.LENT }),
    ).rejects.toThrow('Salary received');
    await expect(apiClient.repayLoan(userId, loan().id, 100, 'k')).rejects.toThrow(
      'Salary received',
    );
    expect(db().loans).toHaveLength(1);
    expect(loan().repaidMinor).toBe(5_000);
    await apiClient.createLoan(userId, { ...input, direction: LoanDirection.BORROWED });
    expect(db().loans).toHaveLength(2);
  });
});

describe('wait queue', () => {
  it('refuses to buy before the 7 days are over, but lets an item be dropped', async () => {
    await expect(apiClient.resolveWaitItem(userId, waiting().id, 'BUY')).rejects.toThrow(
      'still waiting',
    );
    expect(waiting().status).toBe(WaitItemStatus.WAITING);
    await apiClient.resolveWaitItem(userId, waiting().id, 'DROP');
    expect(waiting().status).toBe(WaitItemStatus.DROPPED);
  });

  it('keeps an item waiting when there is no month to log it in', async () => {
    finishWait();
    endMonth();
    await expect(apiClient.resolveWaitItem(userId, waiting().id, 'BUY')).rejects.toThrow(
      'Salary received',
    );
    expect(waiting().status).toBe(WaitItemStatus.WAITING);
  });

  it('logs a purchase once', async () => {
    finishWait();
    await apiClient.resolveWaitItem(userId, waiting().id, 'BUY');
    await expect(apiClient.resolveWaitItem(userId, waiting().id, 'BUY')).rejects.toThrow(
      'already decided',
    );
    expect(db().expenses.filter((e) => e.relatedWaitItemId === waiting().id)).toHaveLength(1);
  });
});

describe('sinking funds', () => {
  it('takes a contribution out of the fund’s bucket', async () => {
    await apiClient.addSinkingContribution(userId, fund().id, 10_000);
    expect(fund().savedMinor).toBe(70_000);
    expect(db().expenses[0]).toMatchObject({ amountMinor: 10_000, bucketId: fund().bucketId });
  });

  it('adds nothing without a budget month', async () => {
    endMonth();
    await expect(apiClient.addSinkingContribution(userId, fund().id, 10_000)).rejects.toThrow(
      'Salary received',
    );
    expect(fund().savedMinor).toBe(60_000);
  });

  it('goes by the month on this device', () => {
    // Local midnight on the 1st is still the previous month in UTC for anyone east of London.
    expect(getMonthKey(new Date(2027, 0, 1, 0, 30))).toBe('2027-01');
    expect(getMonthKey(new Date(2026, 11, 31, 23, 30))).toBe('2026-12');
  });
});

it('ticks a locked bucket as moved, and back', async () => {
  const { allocations } = await apiClient.getDashboard(userId);
  const locked = allocations.find((a) => a.bucketType === 'LOCKED')!;
  const state = () => db().allocations.find((a) => a.id === locked.id)!;
  await apiClient.setBucketMoved(userId, locked.bucketId, false);
  expect(state()).toMatchObject({ transferred: false, transferredAt: null });
  await apiClient.setBucketMoved(userId, locked.bucketId, true);
  expect(state().transferred).toBe(true);
  expect(state().transferredAt).not.toBeNull();
});

describe('restoring a deleted user', () => {
  it('is refused when the email is in use again', async () => {
    const admin = db().users[1]!;
    await apiClient.softDeleteUser(admin, userId, 'x');
    await apiClient.register({ name: 'New', email: 'user@payday.demo', password: 'demo1234' });
    await expect(apiClient.restoreUser(admin, userId)).rejects.toThrow('already uses this email');
  });

  it('keeps a blocked account blocked', async () => {
    const admin = db().users[1]!;
    await apiClient.setUserBlocked(admin, userId, true, 'Suspended');
    await apiClient.softDeleteUser(admin, userId, 'x');
    expect((await apiClient.restoreUser(admin, userId)).status).toBe('BLOCKED');
  });
});
