import { describe, expect, it } from 'vitest';
import {
  BucketHealth,
  BucketType,
  LoanDirection,
  LoanStatus,
  PermissionKey,
  ROLE_IDS,
  SUGGESTED_BUCKET_TEMPLATE,
  UserStatus,
  WaitItemStatus,
  allocateByPercentage,
  calculateLoanTotalsMinor,
  calculateSafeToSpendMinor,
  calculateSavedByWaitingMinor,
  calculateSinkingFundMonthlyNeedMinor,
  getSinkingFundDueNowMinor,
  can,
  checkAdminActionSafeguards,
  computeWaitUntil,
  formatMoney,
  getBucketHealth,
  getFundReadyMonth,
  getMonthsLeft,
  isLastActiveSuperAdmin,
  isRecurringDue,
  isWaitPeriodComplete,
  validateBucketPercentages,
  validateBucketTransfer,
} from '../index';

describe('money helpers', () => {
  it('allocates income by percentage with exact remainder sum', () => {
    const amounts = allocateByPercentage(10000, [30, 30, 15, 10, 3, 4, 8]);
    expect(amounts.reduce((a, b) => a + b, 0)).toBe(10000);
    expect(amounts).toEqual([3000, 3000, 1500, 1000, 300, 400, 800]);
  });

  it('handles rounding remainders cleanly', () => {
    const amounts = allocateByPercentage(100, [33.33, 33.33, 33.34]);
    expect(amounts.reduce((a, b) => a + b, 0)).toBe(100);
  });

  it('formats minor units using currency and locale', () => {
    expect(formatMoney(12345, 'USD', 'en-US')).toContain('123.45');
    expect(formatMoney(5000, 'JPY', 'ja-JP')).toContain('5,000');
  });
});

describe('buckets and safe-to-spend', () => {
  it('validates suggested template sums to 100%', () => {
    const result = validateBucketPercentages(
      SUGGESTED_BUCKET_TEMPLATE.map((b) => ({ percentage: b.percentage, deletedAt: null })),
    );
    expect(result.valid).toBe(true);
    expect(result.totalPercentage).toBe(100);
  });

  it('rejects bucket percentages that do not equal 100%', () => {
    const result = validateBucketPercentages([
      { percentage: 50, deletedAt: null },
      { percentage: 40, deletedAt: null },
    ]);
    expect(result.valid).toBe(false);
  });

  it('computes safe-to-spend from SPEND buckets only', () => {
    const now = new Date().toISOString();
    const base = {
      createdAt: now,
      updatedAt: now,
      createdBy: null,
      updatedBy: null,
      deletedAt: null,
      deletedBy: null,
      version: 1,
      userId: 'u1',
      currency: 'USD',
    };
    const allocations = [
      {
        ...base,
        id: 'a1',
        budgetMonthId: 'm1',
        bucketId: 'b1',
        bucketName: 'Living',
        bucketType: BucketType.SPEND,
        percentage: 30,
        allocatedMinor: 30000,
        transferred: false,
        transferredAt: null,
      },
      {
        ...base,
        id: 'a2',
        budgetMonthId: 'm1',
        bucketId: 'b2',
        bucketName: 'Investing',
        bucketType: BucketType.LOCKED,
        percentage: 70,
        allocatedMinor: 70000,
        transferred: true,
        transferredAt: now,
      },
    ];
    const expenses = [
      {
        ...base,
        id: 'e1',
        budgetMonthId: 'm1',
        bucketId: 'b1',
        amountMinor: 5000,
        note: 'Groceries',
        occurredAt: now,
        isCredit: false,
        relatedLoanId: null,
        relatedRecurringId: null,
        relatedWaitItemId: null,
      },
    ];
    expect(calculateSafeToSpendMinor(allocations, expenses)).toBe(25000);
  });

  it('returns correct bucket health', () => {
    expect(getBucketHealth(10000, 5000)).toBe(BucketHealth.ON_TRACK);
    expect(getBucketHealth(10000, 8500)).toBe(BucketHealth.NEARLY_USED);
    expect(getBucketHealth(10000, 10500)).toBe(BucketHealth.OVER);
  });

  it('forbids transfers involving LOCKED buckets', () => {
    const res = validateBucketTransfer({
      fromBucket: { id: 'b1', name: 'Investing', type: BucketType.LOCKED },
      toBucket: { id: 'b2', name: 'Living', type: BucketType.SPEND },
      amountMinor: 1000,
      reason: 'Need extra cash',
    });
    expect(res.valid).toBe(false);
  });
});

describe('recurring, wait queue, sinking funds, and loans', () => {
  it('checks recurring expense due date once per month', () => {
    const now = new Date('2026-12-20T12:00:00Z');
    expect(
      isRecurringDue(
        { dayOfMonth: 15, lastLoggedMonthKey: '2026-11', isActive: true, deletedAt: null },
        now,
      ),
    ).toBe(true);
    expect(
      isRecurringDue(
        { dayOfMonth: 15, lastLoggedMonthKey: '2026-12', isActive: true, deletedAt: null },
        now,
      ),
    ).toBe(false);
  });

  it('computes wait queue 7-day period, cost-per-use, and saved total', () => {
    const start = new Date('2026-12-01T00:00:00Z');
    const waitUntil = computeWaitUntil(start);
    expect(isWaitPeriodComplete(waitUntil.toISOString(), new Date('2026-12-07T23:59:59Z'))).toBe(
      false,
    );
    expect(isWaitPeriodComplete(waitUntil.toISOString(), new Date('2026-12-08T00:00:00Z'))).toBe(
      true,
    );
    expect(
      calculateSavedByWaitingMinor([
        { priceMinor: 12000, status: WaitItemStatus.DROPPED, deletedAt: null },
        { priceMinor: 5000, status: WaitItemStatus.BOUGHT, deletedAt: null },
      ]),
    ).toBe(12000);
  });

  it('calculates sinking fund monthly need with minimum 1 month', () => {
    const now = new Date('2026-12-20T00:00:00Z');
    expect(getMonthsLeft('2026-12', now)).toBe(1);
    expect(
      calculateSinkingFundMonthlyNeedMinor(
        { targetMinor: 100000, savedMinor: 20000, dueMonth: '2027-04' },
        now,
      ),
    ).toBe(20000);
  });

  it('keeps the monthly amount the same after this month is added', () => {
    const december = new Date('2026-12-20T00:00:00Z');
    const january = new Date('2027-01-20T00:00:00Z');
    const fund = { targetMinor: 480_000, savedMinor: 240_000, dueMonth: '2027-06' };
    expect(calculateSinkingFundMonthlyNeedMinor(fund, december)).toBe(40_000);
    expect(getSinkingFundDueNowMinor(fund, december)).toBe(40_000);

    const added = {
      ...fund,
      savedMinor: 280_000,
      contributedMonthKey: '2026-12',
      contributedMinor: 40_000,
    };
    expect(calculateSinkingFundMonthlyNeedMinor(added, december)).toBe(40_000);
    expect(getSinkingFundDueNowMinor(added, december)).toBe(0);
    // Next month the same amount is due again.
    expect(calculateSinkingFundMonthlyNeedMinor(added, january)).toBe(40_000);
    expect(getSinkingFundDueNowMinor(added, january)).toBe(40_000);
  });

  it('works out when a fixed yearly or monthly amount reaches the target', () => {
    const now = new Date('2026-12-20T00:00:00Z');
    const plan = { targetMinor: 100_000, savedMinor: 0, dueMonth: null, contributionMinor: 40_000 };
    const yearly = { ...plan, everyMonths: 12 as const };
    // Payments in Dec 2026, Dec 2027 and Dec 2028; the last is only 20,000.
    expect(getFundReadyMonth(yearly, now)).toBe('2028-12');
    expect(getFundReadyMonth({ ...plan, everyMonths: 1 }, now)).toBe('2027-02');
    expect(calculateSinkingFundMonthlyNeedMinor(yearly, now)).toBe(3_334);
    expect(getSinkingFundDueNowMinor(yearly, now)).toBe(40_000);

    // Adding this year's amount keeps the date, and nothing is due until 12 months later.
    const added = {
      ...yearly,
      savedMinor: 40_000,
      contributedMonthKey: '2026-12',
      contributedMinor: 40_000,
    };
    const november = new Date('2027-11-20T00:00:00Z');
    const nextDecember = new Date('2027-12-20T00:00:00Z');
    expect(getFundReadyMonth(added, now)).toBe('2028-12');
    expect(getSinkingFundDueNowMinor(added, november)).toBe(0);
    expect(getFundReadyMonth(added, november)).toBe('2028-12');
    expect(getSinkingFundDueNowMinor(added, nextDecember)).toBe(40_000);
    // A payment that is 3 months late moves the date back 3 months.
    expect(getFundReadyMonth(added, new Date('2028-03-20T00:00:00Z'))).toBe('2029-03');
    expect(getFundReadyMonth({ ...yearly, savedMinor: 70_000 }, now)).toBe('2026-12');
  });

  it('computes owedToYou and youOwe for open loans only', () => {
    const totals = calculateLoanTotalsMinor([
      {
        direction: LoanDirection.LENT,
        principalMinor: 10000,
        repaidMinor: 2500,
        status: LoanStatus.OPEN,
        deletedAt: null,
      },
      {
        direction: LoanDirection.BORROWED,
        principalMinor: 5000,
        repaidMinor: 1000,
        status: LoanStatus.OPEN,
        deletedAt: null,
      },
      {
        direction: LoanDirection.LENT,
        principalMinor: 8000,
        repaidMinor: 8000,
        status: LoanStatus.SETTLED,
        deletedAt: null,
      },
    ]);
    expect(totals).toEqual({ owedToYouMinor: 7500, youOweMinor: 4000 });
  });
});

describe('RBAC permissions and admin safeguards', () => {
  it('checks permissions through can() and blocks inactive users', () => {
    expect(
      can(
        { roleId: ROLE_IDS.USER, status: UserStatus.ACTIVE },
        PermissionKey.SELF_BUDGET_MANAGE,
      ),
    ).toBe(true);
    expect(
      can({ roleId: ROLE_IDS.USER, status: UserStatus.ACTIVE }, PermissionKey.ADMIN_ACCESS),
    ).toBe(false);
    expect(
      can(
        { roleId: ROLE_IDS.SUPER_ADMIN, status: UserStatus.BLOCKED },
        PermissionKey.ADMIN_ACCESS,
      ),
    ).toBe(false);
  });

  it('prevents self-blocking and removing the last active super admin', () => {
    const users = [
      { id: 'admin-1', roleId: ROLE_IDS.SUPER_ADMIN, status: UserStatus.ACTIVE, deletedAt: null },
      { id: 'user-1', roleId: ROLE_IDS.USER, status: UserStatus.ACTIVE, deletedAt: null },
    ];
    expect(isLastActiveSuperAdmin(users, 'admin-1')).toBe(true);
    expect(
      checkAdminActionSafeguards({
        actorId: 'admin-1',
        targetUserId: 'admin-1',
        action: 'block',
        allUsers: users,
      }).allowed,
    ).toBe(false);
    expect(
      checkAdminActionSafeguards({
        actorId: 'admin-1',
        targetUserId: 'user-1',
        action: 'block',
        allUsers: users,
      }).allowed,
    ).toBe(true);
  });
});
