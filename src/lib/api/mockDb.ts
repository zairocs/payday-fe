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
} from '@/domain';

const STORAGE_KEY = 'payday_buckets_mock_db_v2';

export interface MockDatabase {
  users: User[];
  buckets: Bucket[];
  budgetMonths: BudgetMonth[];
  allocations: BucketAllocation[];
  expenses: Expense[];
  recurring: RecurringExpense[];
  waitQueue: WaitItem[];
  sinkingFunds: SinkingFund[];
  loans: Loan[];
  loanRepayments: LoanRepayment[];
  transfers: BucketTransfer[];
  sessions: UserSession[];
  auditLogs: AuditLogEntry[];
  supportGrants: SupportAccessGrant[];
  idempotencyKeys: Record<string, unknown>;
}

function nowIso(): string {
  return new Date().toISOString();
}

function baseFields(actorId: string | null = null) {
  const now = nowIso();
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

function enrichUser(u: User): User {
  return {
    ...u,
    roleKey: getRoleKeyForRoleId(u.roleId),
    permissions: getPermissionsForRoleId(u.roleId),
  };
}

const DEMO_ADMIN_ID = '018f0000-0000-7000-9000-000000000002';

function suggestedBuckets(userId: string): Bucket[] {
  return SUGGESTED_BUCKET_TEMPLATE.map((tpl, idx) => ({
    ...baseFields(userId),
    userId,
    name: tpl.name,
    percentage: tpl.percentage,
    type: tpl.type,
    color: tpl.color,
    sortOrder: idx,
    isDefaultSinking: tpl.isDefaultSinking,
  }));
}

function sampleMonth(userId: string): BudgetMonth {
  return {
    ...baseFields(userId),
    userId,
    label: 'December Payday',
    startedAt: '2026-12-01T00:00:00.000Z',
    endedAt: null,
    incomeMinor: 500000, // 5,000.00 sample income
    currency: 'PKR',
    isActive: true,
  };
}

function sampleAllocations(month: BudgetMonth, buckets: Bucket[]): BucketAllocation[] {
  const computed = computeAllocationsForIncome(month.incomeMinor, buckets);
  return buckets.map((b) => ({
    ...baseFields(month.userId),
    userId: month.userId,
    budgetMonthId: month.id,
    bucketId: b.id,
    bucketName: b.name,
    bucketType: b.type,
    percentage: b.percentage,
    allocatedMinor: computed.find((c) => c.bucketId === b.id)?.allocatedMinor ?? 0,
    currency: month.currency,
    transferred: b.type === BucketType.LOCKED,
    transferredAt: b.type === BucketType.LOCKED ? '2026-12-02T09:00:00.000Z' : null,
  }));
}

/**
 * Gives the demo admin the same starting buckets as the demo user. Also runs on databases saved
 * before the admin had any. Returns whether anything was added.
 */
function addDemoAdminBuckets(db: MockDatabase): boolean {
  const isAdmin = (row: { userId: string }) => row.userId === DEMO_ADMIN_ID;
  if (!db.users.some((u) => u.id === DEMO_ADMIN_ID) || db.buckets.some(isAdmin)) return false;

  const buckets = suggestedBuckets(DEMO_ADMIN_ID);
  let month = db.budgetMonths.find((m) => isAdmin(m) && m.isActive && m.deletedAt === null);
  if (!month) {
    month = sampleMonth(DEMO_ADMIN_ID);
    db.budgetMonths.push(month);
  }
  db.buckets.push(...buckets);
  db.allocations.push(...sampleAllocations(month, buckets));
  return true;
}

export function createSeedDatabase(): MockDatabase {
  const now = nowIso();
  const userId = '018f0000-0000-7000-9000-000000000001';
  const adminId = DEMO_ADMIN_ID;

  const demoUser: User = enrichUser({
    id: userId,
    createdAt: '2026-10-01T08:00:00.000Z',
    updatedAt: now,
    createdBy: null,
    updatedBy: null,
    deletedAt: null,
    deletedBy: null,
    version: 1,
    email: 'user@payday.demo',
    name: 'Alex Morgan (Demo User)',
    avatarUrl: null,
    roleId: ROLE_IDS.USER,
    status: UserStatus.ACTIVE,
    currency: 'PKR',
    locale: 'en-US',
    timezone: 'UTC',
    waitThresholdMinor: 5000, // $50.00
    onboardingCompleted: true,
    lastLoginAt: now,
    blockedReason: null,
    deletedReason: null,
  });

  const demoAdmin: User = enrichUser({
    id: adminId,
    createdAt: '2026-09-15T08:00:00.000Z',
    updatedAt: now,
    createdBy: null,
    updatedBy: null,
    deletedAt: null,
    deletedBy: null,
    version: 1,
    email: 'admin@payday.demo',
    name: 'Sam Rivera (Demo Admin)',
    avatarUrl: null,
    roleId: ROLE_IDS.SUPER_ADMIN,
    status: UserStatus.ACTIVE,
    currency: 'PKR',
    locale: 'en-US',
    timezone: 'UTC',
    waitThresholdMinor: 10000,
    onboardingCompleted: true,
    lastLoginAt: now,
    blockedReason: null,
    deletedReason: null,
  });

  const buckets = suggestedBuckets(userId);
  const budgetMonth = sampleMonth(userId);
  const allocations = sampleAllocations(budgetMonth, buckets);

  const livingBucket = buckets.find((b) => b.name === 'Living') ?? buckets[0]!;
  const funBucket = buckets.find((b) => b.name === 'Fun') ?? buckets[0]!;
  const sinkingBucket = buckets.find((b) => b.isDefaultSinking) ?? buckets[0]!;

  const expenses: Expense[] = [
    {
      ...baseFields(userId),
      userId,
      budgetMonthId: budgetMonth.id,
      bucketId: livingBucket.id,
      amountMinor: 14500,
      currency: 'PKR',
      note: 'Weekly groceries (sample)',
      occurredAt: '2026-12-05T14:20:00.000Z',
      isCredit: false,
      relatedLoanId: null,
      relatedRecurringId: null,
      relatedWaitItemId: null,
    },
    {
      ...baseFields(userId),
      userId,
      budgetMonthId: budgetMonth.id,
      bucketId: livingBucket.id,
      amountMinor: 6800,
      currency: 'PKR',
      note: 'Electric utility bill (sample)',
      occurredAt: '2026-12-09T10:15:00.000Z',
      isCredit: false,
      relatedLoanId: null,
      relatedRecurringId: null,
      relatedWaitItemId: null,
    },
    {
      ...baseFields(userId),
      userId,
      budgetMonthId: budgetMonth.id,
      bucketId: funBucket.id,
      amountMinor: 4200,
      currency: 'PKR',
      note: 'Cinema & dinner (sample)',
      occurredAt: '2026-12-12T19:45:00.000Z',
      isCredit: false,
      relatedLoanId: null,
      relatedRecurringId: null,
      relatedWaitItemId: null,
    },
  ];

  const recurring: RecurringExpense[] = [
    {
      ...baseFields(userId),
      userId,
      name: 'Internet plan (sample)',
      amountMinor: 5500,
      currency: 'PKR',
      dayOfMonth: 10,
      bucketId: livingBucket.id,
      lastLoggedMonthKey: '2026-12',
      isActive: true,
    },
    {
      ...baseFields(userId),
      userId,
      name: 'Gym membership (sample)',
      amountMinor: 3500,
      currency: 'PKR',
      dayOfMonth: 25,
      bucketId: livingBucket.id,
      lastLoggedMonthKey: '2026-11',
      isActive: true,
    },
  ];

  const waitQueue: WaitItem[] = [
    {
      ...baseFields(userId),
      userId,
      name: 'Noise-canceling headphones (sample)',
      priceMinor: 24900,
      currency: 'PKR',
      bucketId: funBucket.id,
      status: WaitItemStatus.WAITING,
      waitUntil: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString(),
      resolvedAt: null,
    },
    {
      ...baseFields(userId),
      userId,
      name: 'Mechanical keyboard (sample)',
      priceMinor: 12000,
      currency: 'PKR',
      bucketId: funBucket.id,
      status: WaitItemStatus.DROPPED,
      waitUntil: '2026-12-08T00:00:00.000Z',
      resolvedAt: '2026-12-09T12:00:00.000Z',
    },
  ];

  const sinkingFunds: SinkingFund[] = [
    {
      ...baseFields(userId),
      userId,
      name: 'Annual car insurance (sample)',
      targetMinor: 120000,
      savedMinor: 60000,
      currency: 'PKR',
      dueMonth: '2027-06',
      bucketId: sinkingBucket.id,
    },
  ];

  const loans: Loan[] = [
    {
      ...baseFields(userId),
      userId,
      direction: LoanDirection.LENT,
      person: 'Jordan (sample)',
      principalMinor: 15000,
      repaidMinor: 5000,
      currency: 'PKR',
      bucketId: livingBucket.id,
      note: 'Concert tickets',
      status: LoanStatus.OPEN,
      settledAt: null,
    },
  ];

  const auditLogs: AuditLogEntry[] = [
    {
      id: crypto.randomUUID(),
      actorId: adminId,
      actorEmail: demoAdmin.email,
      action: AuditAction.USER_LOGIN,
      targetUserId: adminId,
      targetEmail: demoAdmin.email,
      reason: null,
      ipAddress: '127.0.0.1',
      device: 'Demo Browser',
      metadata: { mock: true },
      createdAt: now,
    },
  ];

  const db: MockDatabase = {
    users: [demoUser, demoAdmin],
    buckets,
    budgetMonths: [budgetMonth],
    allocations,
    expenses,
    recurring,
    waitQueue,
    sinkingFunds,
    loans,
    loanRepayments: [],
    transfers: [],
    sessions: [
      {
        ...baseFields(userId),
        userId,
        device: 'Current Browser (Demo)',
        ipAddress: '127.0.0.1',
        userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : 'Demo',
        lastActiveAt: now,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
        revokedAt: null,
        isCurrent: true,
      },
    ],
    auditLogs,
    supportGrants: [],
    idempotencyKeys: {},
  };
  addDemoAdminBuckets(db);
  return db;
}

export function loadMockDb(): MockDatabase {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seeded = createSeedDatabase();
      saveMockDb(seeded);
      return seeded;
    }
    const db = JSON.parse(raw) as MockDatabase;
    if (addDemoAdminBuckets(db)) saveMockDb(db);
    return db;
  } catch {
    return createSeedDatabase();
  }
}

export function saveMockDb(db: MockDatabase): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  } catch {
    // Ignore storage quota errors in mock mode
  }
}

export function resetMockDb(): MockDatabase {
  const seeded = createSeedDatabase();
  saveMockDb(seeded);
  return seeded;
}
