import {
  BucketType,
  LoanDirection,
  LoanStatus,
  ROLE_IDS,
  RoleKey,
  SUGGESTED_BUCKET_TEMPLATE,
  UserStatus,
  WaitItemStatus,
  computeAllocationsForIncome,
  getPermissionsForRoleId,
  type Bucket,
  type BucketAllocation,
  type BudgetMonth,
  type Expense,
  type Loan,
  type RecurringExpense,
  type SinkingFund,
  type User,
  type WaitItem,
} from '@/domain';

/** Example API replies for screen tests: one person, a 5,000.00 salary and a little spending. */
const base = (id: string) => ({
  id,
  createdAt: '2026-10-01T08:00:00.000Z',
  updatedAt: '2026-10-01T08:00:00.000Z',
  createdBy: null,
  updatedBy: null,
  deletedAt: null,
  deletedBy: null,
  version: 1,
});

function person(id: string, name: string, roleKey: RoleKey): User {
  const roleId = ROLE_IDS[roleKey];
  return {
    ...base(id),
    email: `${id}@example.com`,
    name,
    avatarUrl: null,
    roleId,
    roleKey,
    permissions: getPermissionsForRoleId(roleId),
    status: UserStatus.ACTIVE,
    currency: 'PKR',
    locale: 'en-US',
    timezone: 'UTC',
    waitThresholdMinor: 500_000,
    onboardingCompleted: true,
    lastLoginAt: null,
    blockedReason: null,
    deletedReason: null,
  };
}
export const user = person('user', 'Alex Morgan', RoleKey.USER);
export const admin = person('admin', 'Sam Rivera', RoleKey.SUPER_ADMIN);

const mine = { userId: user.id, currency: 'PKR' };

export const buckets: Bucket[] = SUGGESTED_BUCKET_TEMPLATE.map((bucket, sortOrder) => ({
  ...base(bucket.name),
  ...bucket,
  userId: user.id,
  sortOrder,
}));
export const bucketId = (name: string) => buckets.find((b) => b.name === name)!.id;

export function monthOf(id: string, label: string, startedAt: string): BudgetMonth {
  return {
    ...base(id),
    ...mine,
    label,
    startedAt,
    endedAt: null,
    incomeMinor: 500_000,
    isActive: true,
  };
}
export const month = monthOf('december', 'December Payday', '2026-12-01T00:00:00.000Z');

export function allocationsOf({ id, incomeMinor }: BudgetMonth): BucketAllocation[] {
  const amounts = computeAllocationsForIncome(incomeMinor, buckets);
  return buckets.map((b, i) => ({
    ...base(`${id}-${b.id}`),
    ...mine,
    budgetMonthId: id,
    bucketId: b.id,
    bucketName: b.name,
    bucketType: b.type,
    percentage: b.percentage,
    allocatedMinor: amounts[i]!.allocatedMinor,
    transferred: b.type === BucketType.LOCKED,
    transferredAt: null,
  }));
}
export const allocations = allocationsOf(month);

export function expenseOf(note: string, bucket: string, amountMinor: number): Expense {
  return {
    ...base(note),
    ...mine,
    budgetMonthId: month.id,
    bucketId: bucketId(bucket),
    amountMinor,
    note,
    occurredAt: '2026-12-05T14:20:00.000Z',
    isCredit: false,
    relatedLoanId: null,
    relatedRecurringId: null,
    relatedWaitItemId: null,
  };
}
export const expenses: Expense[] = [
  expenseOf('Weekly groceries', 'Living', 14_500),
  expenseOf('Electricity', 'Living', 6_800),
  expenseOf('Cinema', 'Fun', 4_200),
];

export const dashboard = {
  activeMonth: month,
  buckets,
  allocations: allocations.map((a) => ({ ...a, salaryMinor: a.allocatedMinor })),
  expenses,
};

export const bill: RecurringExpense = {
  ...base('gym'),
  ...mine,
  name: 'Gym membership',
  amountMinor: 3_500,
  dayOfMonth: 25,
  bucketId: bucketId('Living'),
  lastLoggedMonthKey: '2026-11',
  isActive: true,
};

export const waitItem: WaitItem = {
  ...base('headphones'),
  ...mine,
  name: 'Headphones',
  priceMinor: 24_900,
  bucketId: bucketId('Fun'),
  status: WaitItemStatus.WAITING,
  waitUntil: '2026-12-31T00:00:00.000Z',
  resolvedAt: null,
};

export const fund: SinkingFund = {
  ...base('insurance'),
  ...mine,
  name: 'Car insurance',
  targetMinor: 120_000,
  savedMinor: 60_000,
  dueMonth: '2027-06',
  bucketId: bucketId('Sinking funds'),
};

export const loan: Loan = {
  ...base('loan'),
  ...mine,
  direction: LoanDirection.LENT,
  person: 'Jordan',
  principalMinor: 15_000,
  repaidMinor: 5_000,
  bucketId: bucketId('Living'),
  note: 'Concert tickets',
  status: LoanStatus.OPEN,
  settledAt: null,
};
