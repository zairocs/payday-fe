import {
  AuditAction,
  AuditLogEntry,
  Bucket,
  BucketAllocation,
  BucketTransfer,
  BucketType,
  BudgetMonth,
  Expense,
  Loan,
  LoanDirection,
  LoanRepayment,
  LoanStatus,
  ROLE_IDS,
  RecurringExpense,
  RoleKey,
  SUGGESTED_BUCKET_TEMPLATE,
  SinkingFund,
  SupportAccessGrant,
  User,
  UserSession,
  UserStatus,
  WaitItem,
  WaitItemStatus,
  computeAllocationsForIncome,
  getPermissionsForRoleId,
  getRoleKeyForRoleId,
  allocateByPercentage,
  getContributedThisMonthMinor,
  validateBucketPercentages,
  getMonthKey,
  getBucketSpentMinor,
  getLoanRemainingMinor,
  calculateSafeToSpendMinor,
  computeWaitUntil,
  isWaitPeriodComplete,
  formatMoney,
} from '@/domain';
import { ApiError, PageResponse } from './types';
import { loadMockDb, resetMockDb, saveMockDb, type MockDatabase } from './mockDb';
import { mockSession } from './mockSession';
import { tokenStore } from './tokenStore';

/** PKR 5,000. Smaller purchases aren't worth a 7-day wait. */
const DEFAULT_WAIT_THRESHOLD_MINOR = 500_000;

function enrichUser(u: User): User {
  return {
    ...u,
    roleKey: getRoleKeyForRoleId(u.roleId),
    permissions: getPermissionsForRoleId(u.roleId),
  };
}

function baseEntity(actorId: string | null) {
  const now = new Date().toISOString();
  return {
    id: crypto.randomUUID(),
    createdAt: now,
    updatedAt: now,
    createdBy: actorId,
    updatedBy: actorId,
    deletedAt: null,
    deletedBy: null,
    version: 1,
  };
}

function findActiveMonth(db: MockDatabase, userId: string): BudgetMonth | undefined {
  return db.budgetMonths.find((m) => m.userId === userId && m.isActive && m.deletedAt === null);
}

/** Money can only move in or out of a bucket while a budget month is open. */
function requireActiveMonth(db: MockDatabase, userId: string, doing: string): BudgetMonth {
  const month = findActiveMonth(db, userId);
  if (!month) {
    throw new ApiError({
      type: 'https://payday.buckets/errors/no-active-month',
      title: 'No active budget month',
      status: 400,
      detail: `Press "Salary received" on the dashboard to start a budget month before ${doing}.`,
    });
  }
  return month;
}

function findExpense(db: MockDatabase, userId: string, id: string): Expense {
  const expense = db.expenses.find(
    (e) => e.id === id && e.userId === userId && e.deletedAt === null,
  );
  if (!expense) throw new ApiError({ type: 'about:blank', title: 'Expense not found', status: 404 });
  // The loan's balance depends on these, so they can't change on their own.
  if (expense.relatedLoanId) {
    throw new ApiError({
      type: 'about:blank',
      title: 'This entry belongs to a loan, so it can’t be changed here.',
      status: 409,
    });
  }
  return expense;
}

/** Adds an entry to a bucket. A negative amount puts money back in. */
function logEntry(
  db: MockDatabase,
  month: BudgetMonth,
  entry: Pick<Expense, 'bucketId' | 'amountMinor' | 'currency' | 'note'> &
    Partial<Pick<Expense, 'relatedLoanId' | 'relatedWaitItemId' | 'relatedFundId'>>,
): Expense {
  const expense: Expense = {
    ...baseEntity(month.userId),
    userId: month.userId,
    budgetMonthId: month.id,
    occurredAt: new Date().toISOString(),
    isCredit: entry.amountMinor < 0,
    relatedLoanId: null,
    relatedRecurringId: null,
    relatedWaitItemId: null,
    ...entry,
  };
  db.expenses.unshift(expense);
  return expense;
}

/**
 * Phase 1 Mock API Client implementing the /api/v1 contract.
 * In Phase 2, replace this implementation with real HTTP calls to NestJS.
 */
export const apiClient = {
  async login(email: string, _password: string): Promise<{ accessToken: string; user: User }> {
    const db = loadMockDb();
    const normalized = email.trim().toLowerCase();
    const user = db.users.find((u) => u.email === normalized && u.deletedAt === null);

    if (!user) {
      throw new ApiError({
        type: 'https://payday.buckets/errors/unauthorized',
        title: 'Invalid credentials',
        status: 401,
        detail: 'No active account found for that email. Try user@payday.demo or admin@payday.demo.',
      });
    }

    if (user.status === UserStatus.BLOCKED) {
      throw new ApiError({
        type: 'https://payday.buckets/errors/account-blocked',
        title: 'Account suspended',
        status: 403,
        detail: user.blockedReason ?? 'Your account has been suspended by an administrator.',
      });
    }

    const token = `mock.${crypto.randomUUID()}`;
    tokenStore.set(token);
    mockSession.set(user.id);
    user.lastLoginAt = new Date().toISOString();
    saveMockDb(db);

    return { accessToken: token, user: enrichUser(user) };
  },

  async register(input: {
    name: string;
    email: string;
    password: string;
  }): Promise<{ accessToken: string; user: User }> {
    const db = loadMockDb();
    const normalized = input.email.trim().toLowerCase();
    const exists = db.users.some((u) => u.email === normalized && u.deletedAt === null);
    if (exists) {
      throw new ApiError({
        type: 'https://payday.buckets/errors/conflict',
        title: 'Email already registered',
        status: 409,
        detail: 'An active account with this email already exists.',
      });
    }

    const now = new Date().toISOString();
    // Public registration can ONLY create USER accounts.
    const user: User = {
      ...baseEntity(null),
      email: normalized,
      name: input.name.trim(),
      avatarUrl: null,
      roleId: ROLE_IDS.USER,
      status: UserStatus.ACTIVE,
      currency: 'PKR',
      locale: 'en-US',
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
      waitThresholdMinor: DEFAULT_WAIT_THRESHOLD_MINOR,
      onboardingCompleted: false,
      lastLoginAt: now,
      blockedReason: null,
      deletedReason: null,
    };
    db.users.push(user);

    // Seed suggested buckets for the new user
    SUGGESTED_BUCKET_TEMPLATE.forEach((tpl, idx) => {
      db.buckets.push({
        ...baseEntity(user.id),
        userId: user.id,
        name: tpl.name,
        percentage: tpl.percentage,
        type: tpl.type,
        color: tpl.color,
        sortOrder: idx,
        isDefaultSinking: tpl.isDefaultSinking,
      });
    });

    db.auditLogs.unshift({
      id: crypto.randomUUID(),
      actorId: user.id,
      actorEmail: user.email,
      action: AuditAction.USER_CREATED,
      targetUserId: user.id,
      targetEmail: user.email,
      reason: 'Public registration (USER role)',
      ipAddress: '127.0.0.1',
      device: 'Browser',
      metadata: {},
      createdAt: now,
    });

    const token = `mock.${crypto.randomUUID()}`;
    tokenStore.set(token);
    mockSession.set(user.id);
    saveMockDb(db);
    return { accessToken: token, user: enrichUser(user) };
  },

  async forgotPassword(email: string): Promise<{ message: string }> {
    const normalized = email.trim().toLowerCase();
    return {
      message: `If an account exists for ${normalized}, a password reset link has been sent (mock).`,
    };
  },

  async resetPassword(_token: string, _newPassword: string): Promise<{ message: string }> {
    return { message: 'Password updated successfully (mock). You can now sign in.' };
  },

  async logout(): Promise<void> {
    tokenStore.clear();
    mockSession.clear();
  },

  /** Picks up the last sign-in after a refresh, unless that account was blocked or deleted since. */
  restoreSession(): User | null {
    const userId = mockSession.get();
    if (!userId) return null;
    const user = loadMockDb().users.find((u) => u.id === userId);
    if (!user || user.deletedAt !== null || user.status !== UserStatus.ACTIVE) {
      mockSession.clear();
      return null;
    }
    tokenStore.set(`mock.${crypto.randomUUID()}`);
    return enrichUser(user);
  },

  async updateProfile(
    userId: string,
    patch: Partial<Pick<User, 'name' | 'currency' | 'locale' | 'timezone' | 'waitThresholdMinor' | 'onboardingCompleted'>>,
  ): Promise<User> {
    const db = loadMockDb();
    const user = db.users.find((u) => u.id === userId && u.deletedAt === null);
    if (!user) {
      throw new ApiError({ type: 'about:blank', title: 'User not found', status: 404 });
    }
    Object.assign(user, patch);
    user.updatedAt = new Date().toISOString();
    user.updatedBy = userId;
    user.version += 1;
    saveMockDb(db);
    return enrichUser(user);
  },

  async getBuckets(userId: string): Promise<Bucket[]> {
    const db = loadMockDb();
    return db.buckets
      .filter((b) => b.userId === userId && b.deletedAt === null)
      .sort((a, b) => a.sortOrder - b.sortOrder);
  },

  /**
   * Saves the full list of buckets, and applies it to the current month and future salaries.
   * `moves` says which bucket takes over from each one that was removed.
   */
  async updateBuckets(
    userId: string,
    input: Array<
      Pick<Bucket, 'name' | 'percentage' | 'type' | 'color' | 'isDefaultSinking'> & { id?: string }
    >,
    moves: Record<string, string> = {},
  ): Promise<Bucket[]> {
    const invalid = (title: string) =>
      new ApiError({ type: 'https://payday.buckets/errors/validation', title, status: 400 });
    const check = validateBucketPercentages(input.map((b) => ({ ...b, deletedAt: null })));
    if (!check.valid) throw invalid(check.error ?? 'Invalid bucket percentages');
    if (!input.some((b) => b.type === BucketType.SPEND)) {
      throw invalid('Keep at least one spend bucket.');
    }

    const db = loadMockDb();
    const now = new Date().toISOString();
    const next = input.map((b) => ({
      id: b.id ?? crypto.randomUUID(),
      name: b.name.trim(),
      percentage: b.percentage,
      type: b.type,
      color: b.color,
      isDefaultSinking: b.isDefaultSinking,
    }));
    const nextIds = new Set(next.map((b) => b.id));
    const current = db.buckets.filter((b) => b.userId === userId && b.deletedAt === null);
    const month = findActiveMonth(db, userId);
    const allocations = month
      ? db.allocations.filter((a) => a.budgetMonthId === month.id && a.deletedAt === null)
      : [];

    // Money moved between buckets this month: what each has beyond its share of the salary.
    const shares = allocateByPercentage(
      month?.incomeMinor ?? 0,
      allocations.map((a) => a.percentage),
    );
    const moved = new Map(allocations.map((a, i) => [a.bucketId, a.allocatedMinor - shares[i]!]));

    for (const bucket of current.filter((b) => !nextIds.has(b.id))) {
      const uses = [
        ...db.expenses.filter((e) => e.budgetMonthId === month?.id),
        ...db.recurring,
        ...db.waitQueue,
        ...db.sinkingFunds,
        ...db.loans,
      ].filter((row) => row.bucketId === bucket.id && row.deletedAt === null);
      const movedMinor = moved.get(bucket.id) ?? 0;
      const target = next.find((b) => b.id === moves[bucket.id]);
      if (target) {
        for (const row of uses) row.bucketId = target.id;
        moved.set(target.id, (moved.get(target.id) ?? 0) + movedMinor);
        if (bucket.isDefaultSinking) target.isDefaultSinking = true;
        if (month?.carriedOverTo === bucket.id) month.carriedOverTo = target.id;
      } else if (uses.length > 0 || movedMinor !== 0) {
        throw invalid(`Choose where everything in ${bucket.name} should go.`);
      }
      bucket.deletedAt = now;
      bucket.deletedBy = userId;
      const allocation = allocations.find((a) => a.bucketId === bucket.id);
      if (allocation) allocation.deletedAt = now;
    }

    const saved = next.map((b, sortOrder): Bucket => {
      const existing = current.find((c) => c.id === b.id);
      if (existing) {
        return Object.assign(existing, b, {
          sortOrder,
          updatedAt: now,
          updatedBy: userId,
          version: existing.version + 1,
        });
      }
      const created = { ...baseEntity(userId), userId, sortOrder, ...b };
      db.buckets.push(created);
      return created;
    });

    if (month) {
      const amounts = computeAllocationsForIncome(month.incomeMinor, saved);
      saved.forEach((bucket, i) => {
        const allocatedMinor = amounts[i]!.allocatedMinor + (moved.get(bucket.id) ?? 0);
        const existing = allocations.find((a) => a.bucketId === bucket.id);
        const locked = bucket.type === BucketType.LOCKED;
        // A locked bucket has to be moved again once its amount changes.
        const stillMoved =
          locked &&
          existing?.bucketType === BucketType.LOCKED &&
          existing.allocatedMinor === allocatedMinor;
        const values = {
          bucketName: bucket.name,
          bucketType: bucket.type,
          percentage: bucket.percentage,
          allocatedMinor,
          transferred: locked ? Boolean(stillMoved && existing?.transferred) : true,
          transferredAt: stillMoved ? (existing?.transferredAt ?? null) : null,
        };
        if (existing) {
          Object.assign(existing, values, { updatedAt: now, version: existing.version + 1 });
        } else {
          db.allocations.push({
            ...baseEntity(userId),
            userId,
            budgetMonthId: month.id,
            bucketId: bucket.id,
            currency: month.currency,
            ...values,
          });
        }
      });
    }
    saveMockDb(db);
    return saved;
  },

  /** Changes only the percentages. */
  async updateSplit(
    userId: string,
    split: Array<{ bucketId: string; percentage: number }>,
  ): Promise<void> {
    const buckets = await apiClient.getBuckets(userId);
    const next = new Map(split.map((s) => [s.bucketId, s.percentage]));
    if (next.size !== buckets.length || buckets.some((b) => !next.has(b.id))) {
      throw new ApiError({
        type: 'https://payday.buckets/errors/validation',
        title: 'The split must include every bucket once',
        status: 400,
      });
    }
    await apiClient.updateBuckets(
      userId,
      buckets.map((b) => ({ ...b, percentage: next.get(b.id)! })),
    );
  },

  async getDashboard(userId: string): Promise<{
    activeMonth: BudgetMonth | null;
    buckets: Bucket[];
    allocations: BucketAllocation[];
    expenses: Expense[];
  }> {
    const db = loadMockDb();
    const activeMonth =
      db.budgetMonths.find((m) => m.userId === userId && m.isActive && m.deletedAt === null) ?? null;
    const buckets = db.buckets
      .filter((b) => b.userId === userId && b.deletedAt === null)
      .sort((a, b) => a.sortOrder - b.sortOrder);
    const allocations = activeMonth
      ? db.allocations.filter(
          (a) => a.userId === userId && a.budgetMonthId === activeMonth.id && a.deletedAt === null,
        )
      : [];
    const expenses = activeMonth
      ? db.expenses
          .filter(
            (e) => e.userId === userId && e.budgetMonthId === activeMonth.id && e.deletedAt === null,
          )
          .sort((a, b) => b.occurredAt.localeCompare(a.occurredAt))
      : [];
    return { activeMonth, buckets, allocations, expenses };
  },

  async addExpense(
    userId: string,
    input: { bucketId: string; amountMinor: number; note: string; isCredit?: boolean },
    idempotencyKey: string,
  ): Promise<Expense> {
    const db = loadMockDb();
    if (db.idempotencyKeys[idempotencyKey]) {
      return db.idempotencyKeys[idempotencyKey] as Expense;
    }
    const activeMonth = requireActiveMonth(db, userId, 'adding expenses');
    const amountMinor = Math.abs(input.amountMinor);
    const expense = logEntry(db, activeMonth, {
      bucketId: input.bucketId,
      amountMinor: input.isCredit ? -amountMinor : amountMinor,
      currency: activeMonth.currency,
      note: input.note.trim(),
    });
    db.idempotencyKeys[idempotencyKey] = expense;
    saveMockDb(db);
    return expense;
  },

  async updateExpense(
    userId: string,
    id: string,
    input: { bucketId: string; amountMinor: number; note: string },
  ): Promise<Expense> {
    const db = loadMockDb();
    const expense = findExpense(db, userId, id);
    if (expense.relatedFundId) {
      throw new ApiError({
        type: 'about:blank',
        title: 'This was added to a sinking fund. Delete it, then add the right amount.',
        status: 409,
      });
    }
    expense.bucketId = input.bucketId;
    expense.amountMinor = expense.isCredit ? -Math.abs(input.amountMinor) : input.amountMinor;
    expense.note = input.note.trim();
    expense.updatedAt = new Date().toISOString();
    expense.updatedBy = userId;
    expense.version += 1;
    saveMockDb(db);
    return expense;
  },

  /** Also undoes what logged it: the bill is unpaid, the item waits, the fund loses the amount. */
  async deleteExpense(userId: string, id: string): Promise<void> {
    const db = loadMockDb();
    const expense = findExpense(db, userId, id);
    const month = getMonthKey(new Date(expense.occurredAt));

    const bill = db.recurring.find((r) => r.id === expense.relatedRecurringId);
    if (bill?.lastLoggedMonthKey === month) bill.lastLoggedMonthKey = null;

    const item = db.waitQueue.find((w) => w.id === expense.relatedWaitItemId);
    if (item) {
      item.status = WaitItemStatus.WAITING;
      item.resolvedAt = null;
    }

    const fund = db.sinkingFunds.find((f) => f.id === expense.relatedFundId);
    if (fund) {
      fund.savedMinor = Math.max(0, fund.savedMinor - expense.amountMinor);
      if (fund.contributedMonthKey === month) {
        fund.contributedMinor = Math.max(0, (fund.contributedMinor ?? 0) - expense.amountMinor);
      }
    }

    expense.deletedAt = new Date().toISOString();
    expense.deletedBy = userId;
    saveMockDb(db);
  },

  /** Ticks a locked bucket off the payday list once its money has been moved, or unticks it. */
  async setBucketMoved(userId: string, bucketId: string, moved: boolean): Promise<void> {
    const db = loadMockDb();
    const month = requireActiveMonth(db, userId, 'moving money');
    const allocation = db.allocations.find(
      (a) =>
        a.budgetMonthId === month.id &&
        a.bucketId === bucketId &&
        a.bucketType === BucketType.LOCKED &&
        a.deletedAt === null,
    );
    if (!allocation) {
      throw new ApiError({ type: 'about:blank', title: 'Locked bucket not found', status: 404 });
    }
    const now = new Date().toISOString();
    allocation.transferred = moved;
    allocation.transferredAt = moved ? now : null;
    allocation.updatedAt = now;
    allocation.version += 1;
    saveMockDb(db);
  },

  async transferBetweenSpendBuckets(
    userId: string,
    input: { fromBucketId: string; toBucketId: string; amountMinor: number; reason: string },
    idempotencyKey: string,
  ): Promise<BucketTransfer> {
    const db = loadMockDb();
    if (db.idempotencyKeys[idempotencyKey]) {
      return db.idempotencyKeys[idempotencyKey] as BucketTransfer;
    }
    const activeMonth = db.budgetMonths.find(
      (m) => m.userId === userId && m.isActive && m.deletedAt === null,
    );
    if (!activeMonth) {
      throw new ApiError({ type: 'about:blank', title: 'No active budget month', status: 400 });
    }
    const fromAlloc = db.allocations.find(
      (a) => a.budgetMonthId === activeMonth.id && a.bucketId === input.fromBucketId && a.deletedAt === null,
    );
    const toAlloc = db.allocations.find(
      (a) => a.budgetMonthId === activeMonth.id && a.bucketId === input.toBucketId && a.deletedAt === null,
    );
    if (!fromAlloc || !toAlloc) {
      throw new ApiError({ type: 'about:blank', title: 'Bucket allocation not found', status: 404 });
    }
    if (fromAlloc.bucketType !== BucketType.SPEND || toAlloc.bucketType !== BucketType.SPEND) {
      throw new ApiError({
        type: 'https://payday.buckets/errors/locked-bucket',
        title: 'Cannot transfer from/to LOCKED buckets',
        status: 400,
        detail: 'Money can only be moved between SPEND buckets.',
      });
    }
    const leftMinor =
      fromAlloc.allocatedMinor -
      getBucketSpentMinor(
        fromAlloc.bucketId,
        db.expenses.filter((e) => e.budgetMonthId === activeMonth.id),
      );
    if (input.amountMinor <= 0 || input.amountMinor > leftMinor) {
      const left = formatMoney(Math.max(0, leftMinor), activeMonth.currency);
      throw new ApiError({
        type: 'https://payday.buckets/errors/validation',
        title: `There is only ${left} left in ${fromAlloc.bucketName}.`,
        status: 400,
      });
    }
    fromAlloc.allocatedMinor -= input.amountMinor;
    toAlloc.allocatedMinor += input.amountMinor;
    const now = new Date().toISOString();
    const transfer: BucketTransfer = {
      ...baseEntity(userId),
      userId,
      budgetMonthId: activeMonth.id,
      fromBucketId: input.fromBucketId,
      toBucketId: input.toBucketId,
      amountMinor: input.amountMinor,
      currency: activeMonth.currency,
      reason: input.reason.trim(),
      transferredAt: now,
    };
    db.transfers.unshift(transfer);
    db.idempotencyKeys[idempotencyKey] = transfer;
    saveMockDb(db);
    return transfer;
  },

  /**
   * Closes the current month and splits a new salary. `carryOverTo` is a locked bucket that gets
   * whatever was left to spend.
   */
  async startSalaryMonth(
    userId: string,
    input: { incomeMinor: number; label?: string; carryOverTo?: string },
    idempotencyKey: string,
  ): Promise<BudgetMonth> {
    const db = loadMockDb();
    if (db.idempotencyKeys[idempotencyKey]) {
      return db.idempotencyKeys[idempotencyKey] as BudgetMonth;
    }
    const user = db.users.find((u) => u.id === userId);
    const currency = user?.currency ?? 'PKR';
    const now = new Date().toISOString();

    const buckets = db.buckets.filter((b) => b.userId === userId && b.deletedAt === null);
    const carryTo = buckets.find((b) => b.id === input.carryOverTo);
    if (input.carryOverTo && carryTo?.type !== BucketType.LOCKED) {
      throw new ApiError({
        type: 'https://payday.buckets/errors/validation',
        title: 'Choose a locked bucket for last month’s money.',
        status: 400,
      });
    }
    const previous = findActiveMonth(db, userId);
    const inPrevious = (row: { budgetMonthId: string; deletedAt: string | null }) =>
      row.budgetMonthId === previous?.id && row.deletedAt === null;
    const carriedOverMinor = carryTo
      ? Math.max(
          0,
          calculateSafeToSpendMinor(
            db.allocations.filter(inPrevious),
            db.expenses.filter(inPrevious),
          ),
        )
      : 0;

    for (const m of db.budgetMonths) {
      if (m.userId === userId && m.isActive) {
        m.isActive = false;
        m.endedAt = now;
        m.updatedAt = now;
        m.version += 1;
      }
    }

    const month: BudgetMonth = {
      ...baseEntity(userId),
      userId,
      label: input.label?.trim() || `Payday ${now.slice(0, 10)}`,
      startedAt: now,
      endedAt: null,
      incomeMinor: input.incomeMinor,
      carriedOverMinor,
      carriedOverTo: carriedOverMinor > 0 ? (carryTo?.id ?? null) : null,
      currency,
      isActive: true,
    };
    db.budgetMonths.push(month);

    const computed = computeAllocationsForIncome(input.incomeMinor, buckets);
    for (const b of buckets) {
      const match = computed.find((c) => c.bucketId === b.id);
      db.allocations.push({
        ...baseEntity(userId),
        userId,
        budgetMonthId: month.id,
        bucketId: b.id,
        bucketName: b.name,
        bucketType: b.type,
        percentage: b.percentage,
        allocatedMinor:
          (match?.allocatedMinor ?? 0) + (b.id === month.carriedOverTo ? carriedOverMinor : 0),
        currency,
        transferred: b.type === BucketType.SPEND,
        transferredAt: null,
      });
    }

    db.auditLogs.unshift({
      id: crypto.randomUUID(),
      actorId: userId,
      actorEmail: user?.email ?? 'unknown',
      action: AuditAction.SALARY_RECEIVED,
      targetUserId: userId,
      targetEmail: user?.email ?? null,
      reason: month.label,
      ipAddress: '127.0.0.1',
      device: 'Browser',
      metadata: { incomeMinor: input.incomeMinor, currency },
      createdAt: now,
    });

    db.idempotencyKeys[idempotencyKey] = month;
    saveMockDb(db);
    return month;
  },

  // --- Recurring ---
  async listRecurring(userId: string): Promise<RecurringExpense[]> {
    const db = loadMockDb();
    return db.recurring.filter((r) => r.userId === userId && r.deletedAt === null);
  },
  async createRecurring(
    userId: string,
    input: { name: string; amountMinor: number; dayOfMonth: number; bucketId: string },
  ): Promise<RecurringExpense> {
    const db = loadMockDb();
    const user = db.users.find((u) => u.id === userId);
    const item: RecurringExpense = {
      ...baseEntity(userId),
      userId,
      name: input.name.trim(),
      amountMinor: input.amountMinor,
      currency: user?.currency ?? 'PKR',
      dayOfMonth: Math.min(28, Math.max(1, input.dayOfMonth)),
      bucketId: input.bucketId,
      lastLoggedMonthKey: null,
      isActive: true,
    };
    db.recurring.unshift(item);
    saveMockDb(db);
    return item;
  },
  async updateRecurring(
    userId: string,
    id: string,
    input: { name: string; amountMinor: number; dayOfMonth: number; bucketId: string },
  ): Promise<RecurringExpense> {
    const db = loadMockDb();
    const item = db.recurring.find((r) => r.id === id && r.userId === userId && r.deletedAt === null);
    if (!item) {
      throw new ApiError({ type: 'about:blank', title: 'Recurring bill not found', status: 404 });
    }
    item.name = input.name.trim();
    item.amountMinor = input.amountMinor;
    item.dayOfMonth = Math.min(28, Math.max(1, input.dayOfMonth));
    item.bucketId = input.bucketId;
    item.updatedAt = new Date().toISOString();
    item.updatedBy = userId;
    item.version += 1;
    saveMockDb(db);
    return item;
  },
  /** Logs the bill as an expense and marks it paid for the month (YYYY-MM). A bill is paid once a month. */
  async payRecurring(
    userId: string,
    id: string,
    monthKey: string,
    idempotencyKey: string,
  ): Promise<Expense> {
    const before = loadMockDb();
    if (before.idempotencyKeys[idempotencyKey]) {
      return before.idempotencyKeys[idempotencyKey] as Expense;
    }
    const bill = before.recurring.find(
      (r) => r.id === id && r.userId === userId && r.deletedAt === null,
    );
    if (!bill) {
      throw new ApiError({ type: 'about:blank', title: 'Recurring bill not found', status: 404 });
    }
    if (bill.lastLoggedMonthKey === monthKey) {
      throw new ApiError({
        type: 'https://payday.buckets/errors/already-paid',
        title: 'Bill already paid',
        status: 409,
        detail: `${bill.name} is already paid this month.`,
      });
    }
    const { id: expenseId } = await apiClient.addExpense(
      userId,
      {
        bucketId: bill.bucketId,
        amountMinor: bill.amountMinor,
        note: `Recurring: ${bill.name}`,
      },
      idempotencyKey,
    );
    const db = loadMockDb();
    const expense = db.expenses.find((e) => e.id === expenseId)!;
    expense.relatedRecurringId = id;
    db.idempotencyKeys[idempotencyKey] = expense;
    const paid = db.recurring.find((r) => r.id === id)!;
    paid.lastLoggedMonthKey = monthKey;
    paid.updatedAt = new Date().toISOString();
    paid.updatedBy = userId;
    paid.version += 1;
    saveMockDb(db);
    return expense;
  },
  async deleteRecurring(userId: string, id: string): Promise<void> {
    const db = loadMockDb();
    const item = db.recurring.find((r) => r.id === id && r.userId === userId);
    if (item) {
      item.deletedAt = new Date().toISOString();
      item.deletedBy = userId;
      saveMockDb(db);
    }
  },

  // --- Wait Queue ---
  async listWaitItems(userId: string): Promise<WaitItem[]> {
    const db = loadMockDb();
    return db.waitQueue
      .filter((w) => w.userId === userId && w.deletedAt === null)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },
  async createWaitItem(
    userId: string,
    input: { name: string; priceMinor: number; bucketId: string },
  ): Promise<WaitItem> {
    const db = loadMockDb();
    const user = db.users.find((u) => u.id === userId);
    const item: WaitItem = {
      ...baseEntity(userId),
      userId,
      name: input.name.trim(),
      priceMinor: input.priceMinor,
      currency: user?.currency ?? 'PKR',
      bucketId: input.bucketId,
      status: WaitItemStatus.WAITING,
      waitUntil: computeWaitUntil().toISOString(),
      resolvedAt: null,
    };
    db.waitQueue.unshift(item);
    saveMockDb(db);
    return item;
  },
  async resolveWaitItem(userId: string, id: string, action: 'BUY' | 'DROP'): Promise<WaitItem> {
    const db = loadMockDb();
    const item = db.waitQueue.find((w) => w.id === id && w.userId === userId && w.deletedAt === null);
    if (!item) {
      throw new ApiError({ type: 'about:blank', title: 'Wait item not found', status: 404 });
    }
    if (item.status !== WaitItemStatus.WAITING) {
      throw new ApiError({
        type: 'about:blank',
        title: `${item.name} is already decided.`,
        status: 409,
      });
    }
    if (action === 'BUY') {
      if (!isWaitPeriodComplete(item.waitUntil)) {
        throw new ApiError({
          type: 'https://payday.buckets/errors/still-waiting',
          title: `${item.name} is still waiting. You can buy it once the 7 days are over.`,
          status: 409,
        });
      }
      logEntry(db, requireActiveMonth(db, userId, 'buying this'), {
        bucketId: item.bucketId,
        amountMinor: item.priceMinor,
        currency: item.currency,
        note: `Bought from wait queue: ${item.name}`,
        relatedWaitItemId: item.id,
      });
    }
    const now = new Date().toISOString();
    item.status = action === 'BUY' ? WaitItemStatus.BOUGHT : WaitItemStatus.DROPPED;
    item.resolvedAt = now;
    item.updatedAt = now;
    item.version += 1;
    saveMockDb(db);
    return item;
  },

  // --- Sinking Funds ---
  async listSinkingFunds(userId: string): Promise<SinkingFund[]> {
    const db = loadMockDb();
    return db.sinkingFunds.filter((s) => s.userId === userId && s.deletedAt === null);
  },
  async createSinkingFund(
    userId: string,
    input: { name: string; targetMinor: number; savedMinor: number; dueMonth: string; bucketId: string },
  ): Promise<SinkingFund> {
    const db = loadMockDb();
    const user = db.users.find((u) => u.id === userId);
    const fund: SinkingFund = {
      ...baseEntity(userId),
      userId,
      name: input.name.trim(),
      targetMinor: input.targetMinor,
      savedMinor: input.savedMinor,
      currency: user?.currency ?? 'PKR',
      dueMonth: input.dueMonth,
      bucketId: input.bucketId,
    };
    db.sinkingFunds.unshift(fund);
    saveMockDb(db);
    return fund;
  },
  /** Moves money from the fund's bucket into the fund. */
  async addSinkingContribution(userId: string, id: string, amountMinor: number): Promise<SinkingFund> {
    const db = loadMockDb();
    const fund = db.sinkingFunds.find((s) => s.id === id && s.userId === userId && s.deletedAt === null);
    if (!fund) {
      throw new ApiError({ type: 'about:blank', title: 'Sinking fund not found', status: 404 });
    }
    const added = Math.min(amountMinor, Math.max(0, fund.targetMinor - fund.savedMinor));
    if (added > 0) {
      logEntry(db, requireActiveMonth(db, userId, 'adding to a fund'), {
        bucketId: fund.bucketId,
        amountMinor: added,
        currency: fund.currency,
        note: `Saved for ${fund.name}`,
        relatedFundId: fund.id,
      });
    }
    fund.contributedMinor = getContributedThisMonthMinor(fund) + added;
    fund.contributedMonthKey = getMonthKey(new Date());
    fund.savedMinor += added;
    fund.updatedAt = new Date().toISOString();
    fund.version += 1;
    saveMockDb(db);
    return fund;
  },
  async deleteSinkingFund(userId: string, id: string): Promise<void> {
    const db = loadMockDb();
    const fund = db.sinkingFunds.find((s) => s.id === id && s.userId === userId);
    if (fund) {
      fund.deletedAt = new Date().toISOString();
      fund.deletedBy = userId;
      saveMockDb(db);
    }
  },

  // --- Loans ---
  async listLoans(userId: string): Promise<Loan[]> {
    const db = loadMockDb();
    return db.loans
      .filter((l) => l.userId === userId && l.deletedAt === null)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },
  async createLoan(
    userId: string,
    input: { direction: LoanDirection; person: string; principalMinor: number; bucketId: string; note: string },
  ): Promise<Loan> {
    const db = loadMockDb();
    const user = db.users.find((u) => u.id === userId);
    // Lent money leaves a bucket now, so there has to be a month to take it from.
    const lentFrom =
      input.direction === LoanDirection.LENT ? requireActiveMonth(db, userId, 'lending') : null;
    const loan: Loan = {
      ...baseEntity(userId),
      userId,
      direction: input.direction,
      person: input.person.trim(),
      principalMinor: input.principalMinor,
      repaidMinor: 0,
      currency: user?.currency ?? 'PKR',
      bucketId: input.bucketId,
      note: input.note.trim(),
      status: LoanStatus.OPEN,
      settledAt: null,
    };
    db.loans.unshift(loan);
    if (lentFrom) {
      logEntry(db, lentFrom, {
        bucketId: input.bucketId,
        amountMinor: input.principalMinor,
        currency: loan.currency,
        note: `Lent to ${loan.person}${loan.note ? `: ${loan.note}` : ''}`,
        relatedLoanId: loan.id,
      });
    }
    saveMockDb(db);
    return loan;
  },
  async repayLoan(
    userId: string,
    loanId: string,
    amountMinor: number,
    idempotencyKey: string,
  ): Promise<LoanRepayment> {
    const db = loadMockDb();
    if (db.idempotencyKeys[idempotencyKey]) {
      return db.idempotencyKeys[idempotencyKey] as LoanRepayment;
    }
    const loan = db.loans.find((l) => l.id === loanId && l.userId === userId && l.deletedAt === null);
    if (!loan) {
      throw new ApiError({ type: 'about:blank', title: 'Loan not found', status: 404 });
    }
    const remaining = getLoanRemainingMinor(loan);
    if (amountMinor > remaining) {
      throw new ApiError({
        type: 'https://payday.buckets/errors/validation',
        title: `This is more than the ${formatMoney(remaining, loan.currency)} left to repay.`,
        status: 400,
      });
    }
    const activeMonth = requireActiveMonth(db, userId, 'recording a repayment');
    const now = new Date().toISOString();
    loan.repaidMinor += amountMinor;
    if (loan.repaidMinor >= loan.principalMinor) {
      loan.status = LoanStatus.SETTLED;
      loan.settledAt = now;
    }
    const repayment: LoanRepayment = {
      ...baseEntity(userId),
      userId,
      loanId: loan.id,
      budgetMonthId: activeMonth.id,
      bucketId: loan.bucketId,
      amountMinor,
      currency: loan.currency,
      note: `Repayment (${loan.person})`,
      repaidAt: now,
    };
    db.loanRepayments.unshift(repayment);
    logEntry(db, activeMonth, {
      bucketId: loan.bucketId,
      // Repaying a LENT loan credits the bucket; repaying a BORROWED loan deducts.
      amountMinor: loan.direction === LoanDirection.LENT ? -amountMinor : amountMinor,
      currency: loan.currency,
      note: `Loan repayment: ${loan.person}`,
      relatedLoanId: loan.id,
    });
    db.idempotencyKeys[idempotencyKey] = repayment;
    saveMockDb(db);
    return repayment;
  },

  // --- Reports & Export ---
  async getReportsData(userId: string) {
    const db = loadMockDb();
    return {
      budgetMonths: db.budgetMonths.filter((m) => m.userId === userId && m.deletedAt === null),
      allocations: db.allocations.filter((a) => a.userId === userId && a.deletedAt === null),
      expenses: db.expenses.filter((e) => e.userId === userId && e.deletedAt === null),
      sinkingFunds: db.sinkingFunds.filter((s) => s.userId === userId && s.deletedAt === null),
      loans: db.loans.filter((l) => l.userId === userId && l.deletedAt === null),
    };
  },

  async exportUserData(userId: string) {
    const db = loadMockDb();
    return {
      exportedAt: new Date().toISOString(),
      buckets: db.buckets.filter((b) => b.userId === userId && b.deletedAt === null),
      budgetMonths: db.budgetMonths.filter((m) => m.userId === userId && m.deletedAt === null),
      expenses: db.expenses.filter((e) => e.userId === userId && e.deletedAt === null),
      recurring: db.recurring.filter((r) => r.userId === userId && r.deletedAt === null),
      waitQueue: db.waitQueue.filter((w) => w.userId === userId && w.deletedAt === null),
      sinkingFunds: db.sinkingFunds.filter((s) => s.userId === userId && s.deletedAt === null),
      loans: db.loans.filter((l) => l.userId === userId && l.deletedAt === null),
    };
  },

  async listSessions(userId: string): Promise<UserSession[]> {
    const db = loadMockDb();
    return db.sessions.filter((s) => s.userId === userId && s.deletedAt === null && s.revokedAt === null);
  },

  // --- Admin ---
  async listAdminUsers(params: {
    page?: number;
    limit?: number;
    search?: string;
    status?: string;
    role?: string;
    includeDeleted?: boolean;
  } = {}): Promise<PageResponse<User>> {
    const db = loadMockDb();
    const page = Math.max(1, params.page ?? 1);
    const limit = Math.max(1, params.limit ?? 10);
    const q = params.search?.trim().toLowerCase() ?? '';

    const all = db.users
      .filter((u) => (params.includeDeleted ? true : u.deletedAt === null))
      .map(enrichUser)
      .filter((u) => {
        if (q && !u.name.toLowerCase().includes(q) && !u.email.toLowerCase().includes(q)) return false;
        if (params.status && params.status !== 'ALL' && u.status !== params.status) return false;
        if (params.role && params.role !== 'ALL' && u.roleKey !== params.role) return false;
        return true;
      });
    const start = (page - 1) * limit;
    return {
      items: all.slice(start, start + limit),
      page,
      limit,
      total: all.length,
      totalPages: Math.max(1, Math.ceil(all.length / limit)),
    };
  },

  /** Includes their salary and bucket totals, but never individual expenses. */
  async getAdminUserDetail(userId: string) {
    const db = loadMockDb();
    const user = db.users.find((u) => u.id === userId);
    if (!user) {
      throw new ApiError({ type: 'about:blank', title: 'User not found', status: 404 });
    }
    const { activeMonth, buckets, allocations, expenses } = await this.getDashboard(userId);
    return {
      user: enrichUser(user),
      month: activeMonth,
      buckets: buckets.map((b) => {
        const allocation = allocations.find((a) => a.bucketId === b.id);
        const allocatedMinor = allocation?.allocatedMinor ?? 0;
        const spentMinor = getBucketSpentMinor(b.id, expenses);
        return {
          id: b.id,
          name: b.name,
          percentage: allocation?.percentage ?? b.percentage,
          locked: b.type === BucketType.LOCKED,
          transferred: allocation?.transferred ?? false,
          allocatedMinor,
          spentMinor,
          remainingMinor: allocatedMinor - spentMinor,
        };
      }),
      sessions: db.sessions.filter((s) => s.userId === userId && s.deletedAt === null),
      activity: db.auditLogs.filter((l) => l.targetUserId === userId || l.actorId === userId),
      counts: {
        buckets: db.buckets.filter((b) => b.userId === userId && b.deletedAt === null).length,
        expenses: db.expenses.filter((e) => e.userId === userId && e.deletedAt === null).length,
        loans: db.loans.filter((l) => l.userId === userId && l.deletedAt === null).length,
        sinkingFunds: db.sinkingFunds.filter((s) => s.userId === userId && s.deletedAt === null).length,
      },
    };
  },

  async createAdminUser(
    actor: User,
    input: { name: string; email: string; roleKey: RoleKey },
  ): Promise<User> {
    const db = loadMockDb();
    const normalized = input.email.trim().toLowerCase();
    if (db.users.some((u) => u.email === normalized && u.deletedAt === null)) {
      throw new ApiError({ type: 'about:blank', title: 'Email already exists', status: 409 });
    }
    const now = new Date().toISOString();
    const user: User = {
      ...baseEntity(actor.id),
      email: normalized,
      name: input.name.trim(),
      avatarUrl: null,
      roleId: input.roleKey === RoleKey.SUPER_ADMIN ? ROLE_IDS.SUPER_ADMIN : ROLE_IDS.USER,
      status: UserStatus.ACTIVE,
      currency: 'PKR',
      locale: 'en-US',
      timezone: 'UTC',
      waitThresholdMinor: DEFAULT_WAIT_THRESHOLD_MINOR,
      onboardingCompleted: false,
      lastLoginAt: null,
      blockedReason: null,
      deletedReason: null,
    };
    db.users.push(user);
    db.auditLogs.unshift({
      id: crypto.randomUUID(),
      actorId: actor.id,
      actorEmail: actor.email,
      action: AuditAction.USER_CREATED,
      targetUserId: user.id,
      targetEmail: user.email,
      reason: `Invited as ${input.roleKey}`,
      ipAddress: '127.0.0.1',
      device: 'Admin Console',
      metadata: { roleKey: input.roleKey },
      createdAt: now,
    });
    saveMockDb(db);
    return enrichUser(user);
  },

  async updateAdminUser(
    actor: User,
    userId: string,
    input: { name: string; email: string },
  ): Promise<User> {
    const db = loadMockDb();
    const user = db.users.find((u) => u.id === userId && u.deletedAt === null);
    if (!user) throw new ApiError({ type: 'about:blank', title: 'User not found', status: 404 });
    const name = input.name.trim();
    const email = input.email.trim().toLowerCase();
    if (db.users.some((u) => u.id !== userId && u.email === email && u.deletedAt === null)) {
      throw new ApiError({
        type: 'about:blank',
        title: 'Another account already uses this email.',
        status: 409,
      });
    }
    const changed = [name !== user.name && 'name', email !== user.email && 'email'].filter(Boolean);
    if (changed.length === 0) return enrichUser(user);

    Object.assign(user, { name, email });
    user.updatedAt = new Date().toISOString();
    user.updatedBy = actor.id;
    user.version += 1;
    db.auditLogs.unshift({
      id: crypto.randomUUID(),
      actorId: actor.id,
      actorEmail: actor.email,
      action: AuditAction.USER_UPDATED,
      targetUserId: user.id,
      targetEmail: user.email,
      reason: `Changed ${changed.join(' and ')}`,
      ipAddress: '127.0.0.1',
      device: 'Admin Console',
      metadata: {},
      createdAt: user.updatedAt,
    });
    saveMockDb(db);
    return enrichUser(user);
  },

  async setUserBlocked(actor: User, userId: string, blocked: boolean, reason: string): Promise<User> {
    const db = loadMockDb();
    const user = db.users.find((u) => u.id === userId && u.deletedAt === null);
    if (!user) throw new ApiError({ type: 'about:blank', title: 'User not found', status: 404 });
    if (actor.id === user.id) {
      throw new ApiError({ type: 'about:blank', title: 'Cannot block yourself', status: 400 });
    }
    user.status = blocked ? UserStatus.BLOCKED : UserStatus.ACTIVE;
    user.blockedReason = blocked ? reason : null;
    user.updatedAt = new Date().toISOString();
    user.version += 1;
    db.auditLogs.unshift({
      id: crypto.randomUUID(),
      actorId: actor.id,
      actorEmail: actor.email,
      action: blocked ? AuditAction.USER_BLOCKED : AuditAction.USER_UNBLOCKED,
      targetUserId: user.id,
      targetEmail: user.email,
      reason,
      ipAddress: '127.0.0.1',
      device: 'Admin Console',
      metadata: {},
      createdAt: user.updatedAt,
    });
    saveMockDb(db);
    return enrichUser(user);
  },

  async softDeleteUser(actor: User, userId: string, reason: string): Promise<void> {
    const db = loadMockDb();
    const user = db.users.find((u) => u.id === userId && u.deletedAt === null);
    if (!user) throw new ApiError({ type: 'about:blank', title: 'User not found', status: 404 });
    if (actor.id === user.id) {
      throw new ApiError({ type: 'about:blank', title: 'Cannot delete yourself', status: 400 });
    }
    const now = new Date().toISOString();
    user.deletedAt = now;
    user.deletedBy = actor.id;
    user.deletedReason = reason;
    user.status = UserStatus.DELETED;
    db.auditLogs.unshift({
      id: crypto.randomUUID(),
      actorId: actor.id,
      actorEmail: actor.email,
      action: AuditAction.USER_SOFT_DELETED,
      targetUserId: user.id,
      targetEmail: user.email,
      reason,
      ipAddress: '127.0.0.1',
      device: 'Admin Console',
      metadata: {},
      createdAt: now,
    });
    saveMockDb(db);
  },

  async restoreUser(actor: User, userId: string): Promise<User> {
    const db = loadMockDb();
    const user = db.users.find((u) => u.id === userId);
    if (!user) throw new ApiError({ type: 'about:blank', title: 'User not found', status: 404 });
    if (db.users.some((u) => u.id !== userId && u.email === user.email && u.deletedAt === null)) {
      throw new ApiError({
        type: 'about:blank',
        title: 'Another account already uses this email.',
        status: 409,
      });
    }
    const now = new Date().toISOString();
    user.deletedAt = null;
    user.deletedBy = null;
    user.deletedReason = null;
    user.status = user.blockedReason ? UserStatus.BLOCKED : UserStatus.ACTIVE;
    db.auditLogs.unshift({
      id: crypto.randomUUID(),
      actorId: actor.id,
      actorEmail: actor.email,
      action: AuditAction.USER_RESTORED,
      targetUserId: user.id,
      targetEmail: user.email,
      reason: 'Restored within 30-day grace period',
      ipAddress: '127.0.0.1',
      device: 'Admin Console',
      metadata: {},
      createdAt: now,
    });
    saveMockDb(db);
    return enrichUser(user);
  },

  async startSupportAccess(actor: User, targetUserId: string, reason: string): Promise<SupportAccessGrant> {
    const db = loadMockDb();
    const target = db.users.find((u) => u.id === targetUserId);
    const now = new Date();
    const grant: SupportAccessGrant = {
      ...baseEntity(actor.id),
      adminId: actor.id,
      targetUserId,
      reason,
      startedAt: now.toISOString(),
      expiresAt: new Date(now.getTime() + 30 * 60 * 1000).toISOString(),
      endedAt: null,
    };
    db.supportGrants.unshift(grant);
    db.auditLogs.unshift({
      id: crypto.randomUUID(),
      actorId: actor.id,
      actorEmail: actor.email,
      action: AuditAction.SUPPORT_ACCESS_STARTED,
      targetUserId,
      targetEmail: target?.email ?? null,
      reason,
      ipAddress: '127.0.0.1',
      device: 'Admin Console',
      metadata: { expiresAt: grant.expiresAt },
      createdAt: now.toISOString(),
    });
    saveMockDb(db);
    return grant;
  },

  async listAuditLogs(): Promise<AuditLogEntry[]> {
    const db = loadMockDb();
    return db.auditLogs;
  },

  /** Also signs out, since the account in use may no longer exist. */
  resetDemoData() {
    tokenStore.clear();
    mockSession.clear();
    return resetMockDb();
  },
};
