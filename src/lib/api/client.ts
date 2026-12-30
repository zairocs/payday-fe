import type {
  AuditLogEntry,
  Bucket,
  BucketAllocation,
  BucketTransfer,
  BudgetMonth,
  Expense,
  Loan,
  LoanRepayment,
  RecurringExpense,
  RoleKey,
  SinkingFund,
  User,
  UserSession,
  WaitItem,
} from '@/domain';
import { refreshSession, request, type SignedIn } from './http';
import { tokenStore } from './tokenStore';
import type { PageRequest, PageResponse } from './types';

type BucketInput = Pick<Bucket, 'name' | 'percentage' | 'type' | 'color' | 'isDefaultSinking'> & {
  id?: string;
  amountMinor?: number;
};
type ExpenseInput = Pick<Expense, 'bucketId' | 'amountMinor' | 'note'>;
type BillInput = Pick<RecurringExpense, 'name' | 'amountMinor' | 'dayOfMonth' | 'bucketId'>;
type FundInput = Pick<SinkingFund, 'name' | 'targetMinor' | 'bucketId'> & {
  savedMinor?: number;
} & ({ dueMonth: string } | { contributionMinor: number; everyMonths: 1 | 12 });

export interface Dashboard {
  activeMonth: BudgetMonth | null;
  buckets: Bucket[];
  /** `salaryMinor` is the bucket's part of the salary, without money moved in or out. */
  allocations: Array<BucketAllocation & { salaryMinor: number }>;
  expenses: Expense[];
}

export interface ReportsData {
  budgetMonths: BudgetMonth[];
  allocations: BucketAllocation[];
  expenses: Expense[];
  sinkingFunds: SinkingFund[];
  loans: Loan[];
}

/** Totals only: admins never see individual entries. */
export interface AdminUserDetail {
  user: User;
  month: BudgetMonth | null;
  buckets: Array<{
    id: string;
    name: string;
    percentage: number;
    locked: boolean;
    transferred: boolean;
    allocatedMinor: number;
    spentMinor: number;
    remainingMinor: number;
  }>;
  sessions: UserSession[];
  activity: AuditLogEntry[];
  counts: { buckets: number; expenses: number; loans: number; sinkingFunds: number };
}

async function signIn(path: string, body: unknown): Promise<SignedIn> {
  const signedIn = await request<SignedIn>('POST', path, { body });
  tokenStore.set(signedIn.accessToken);
  return signedIn;
}

/** The API in PHASE2.md. The server works out who is asking from the access token. */
export const apiClient = {
  // --- Signing in ---
  login: (email: string, password: string) => signIn('/auth/login', { email, password }),
  register: (input: { name: string; email: string; password: string }) =>
    signIn('/auth/register', { ...input, timezone: deviceTimezone() }),
  forgotPassword: (email: string) =>
    request<{ message: string }>('POST', '/auth/forgot-password', { body: { email } }),
  /** Swaps the emailed code for a token that can set a new password. */
  verifyResetCode: (email: string, code: string) =>
    request<{ token: string }>('POST', '/auth/verify-reset-code', { body: { email, code } }),
  resetPassword: (token: string, password: string) =>
    request<{ message: string }>('POST', '/auth/reset-password', { body: { token, password } }),
  async logout(): Promise<void> {
    await request('POST', '/auth/logout');
    tokenStore.clear();
  },
  /** Picks up the last sign-in after a page load. Null when nobody is signed in. */
  restoreSession: refreshSession,

  // --- Account ---
  updateProfile: (
    body: Partial<
      Pick<User, 'name' | 'currency' | 'locale' | 'timezone' | 'waitThresholdMinor'>
    > & { onboardingCompleted?: true },
  ) => request<User>('PATCH', '/me', { body }),
  listSessions: () => request<UserSession[]>('GET', '/me/sessions'),
  /** Keeps this device signed in, and signs out the others. */
  changePassword: (currentPassword: string, password: string) =>
    request<void>('POST', '/me/password', { body: { currentPassword, password } }),
  revokeOtherSessions: () => request<{ revoked: number }>('POST', '/me/sessions/revoke-others'),
  exportUserData: () => request<Record<string, unknown>>('GET', '/me/export'),

  // --- Budget ---
  getDashboard: () => request<Dashboard>('GET', '/dashboard'),
  getReportsData: () => request<ReportsData>('GET', '/reports'),
  getBuckets: () => request<Bucket[]>('GET', '/buckets'),
  /**
   * Saves the full list of buckets, and applies it to the current month and future salaries.
   * `moves` says which bucket takes over from each one that was removed.
   */
  updateBuckets: (buckets: BucketInput[], moves: Record<string, string> = {}) =>
    request<Bucket[]>('PUT', '/buckets', { body: { buckets, moves } }),
  /** Changes only how the salary is split. The amounts are saved exactly. */
  async updateSplit(
    split: Array<{ bucketId: string; percentage: number; amountMinor: number }>,
  ): Promise<Bucket[]> {
    const next = new Map(split.map(({ bucketId, ...share }) => [bucketId, share]));
    const buckets = await apiClient.getBuckets();
    return apiClient.updateBuckets(buckets.map((b) => ({ ...b, ...next.get(b.id) })));
  },
  /**
   * Closes the current month and splits a new salary. `carryOverTo` is a locked bucket that gets
   * whatever was left to spend.
   */
  startSalaryMonth: (
    body: { incomeMinor: number; label?: string; carryOverTo?: string },
    idempotencyKey: string,
  ) => request<BudgetMonth>('POST', '/budget-months/salary', { body, idempotencyKey }),
  /** Ticks a locked bucket off the payday list once its money has been moved, or unticks it. */
  setBucketMoved: (bucketId: string, transferred: boolean) =>
    request<void>('PATCH', `/budget-months/active/allocations/${bucketId}`, {
      body: { transferred },
    }),
  transferBetweenSpendBuckets: (
    body: { fromBucketId: string; toBucketId: string; amountMinor: number; reason: string },
    idempotencyKey: string,
  ) => request<BucketTransfer>('POST', '/transfers', { body, idempotencyKey }),

  // --- Expenses ---
  addExpense: (body: ExpenseInput & { isCredit?: boolean }, idempotencyKey: string) =>
    request<Expense>('POST', '/expenses', { body, idempotencyKey }),
  updateExpense: (id: string, body: ExpenseInput) =>
    request<Expense>('PATCH', `/expenses/${id}`, { body }),
  /** Also undoes what logged it: the bill is unpaid, the item waits, the fund loses the amount. */
  deleteExpense: (id: string) => request<void>('DELETE', `/expenses/${id}`),

  // --- Recurring bills ---
  listRecurring: () => request<RecurringExpense[]>('GET', '/recurring'),
  createRecurring: (body: BillInput) => request<RecurringExpense>('POST', '/recurring', { body }),
  updateRecurring: (id: string, body: BillInput) =>
    request<RecurringExpense>('PATCH', `/recurring/${id}`, { body }),
  /** Logs the bill as an expense and marks it paid for this month. */
  payRecurring: (id: string, idempotencyKey: string) =>
    request<Expense>('POST', `/recurring/${id}/pay`, { idempotencyKey }),
  deleteRecurring: (id: string) => request<void>('DELETE', `/recurring/${id}`),

  // --- Wait queue ---
  listWaitItems: () => request<WaitItem[]>('GET', '/wait-queue'),
  createWaitItem: (body: Pick<WaitItem, 'name' | 'priceMinor' | 'bucketId'>) =>
    request<WaitItem>('POST', '/wait-queue', { body }),
  resolveWaitItem: (id: string, action: 'BUY' | 'DROP') =>
    request<WaitItem>('PATCH', `/wait-queue/${id}`, { body: { action } }),

  // --- Sinking funds ---
  listSinkingFunds: () => request<SinkingFund[]>('GET', '/sinking-funds'),
  createSinkingFund: (body: FundInput) => request<SinkingFund>('POST', '/sinking-funds', { body }),
  /** Without `savedMinor`, what is saved stays as it is. */
  updateSinkingFund: (id: string, body: FundInput) =>
    request<SinkingFund>('PATCH', `/sinking-funds/${id}`, { body }),
  /** Moves money from the fund's bucket into the fund. */
  addSinkingContribution: (id: string, amountMinor: number, idempotencyKey: string) =>
    request<SinkingFund>('POST', `/sinking-funds/${id}/contributions`, {
      body: { amountMinor },
      idempotencyKey,
    }),
  deleteSinkingFund: (id: string) => request<void>('DELETE', `/sinking-funds/${id}`),

  // --- Loans ---
  listLoans: () => request<Loan[]>('GET', '/loans'),
  createLoan: (
    body: Pick<Loan, 'direction' | 'person' | 'principalMinor' | 'bucketId' | 'note'>,
    idempotencyKey: string,
  ) => request<Loan>('POST', '/loans', { body, idempotencyKey }),
  repayLoan: (id: string, amountMinor: number, idempotencyKey: string) =>
    request<LoanRepayment>('POST', `/loans/${id}/repayments`, {
      body: { amountMinor },
      idempotencyKey,
    }),

  // --- Admin ---
  listAdminUsers: (query: PageRequest & { status?: string; includeDeleted?: boolean }) =>
    request<PageResponse<User>>('GET', '/admin/users', { query: { ...query } }),
  getAdminUserDetail: (id: string) => request<AdminUserDetail>('GET', `/admin/users/${id}`),
  createAdminUser: (body: { name: string; email: string; roleKey: RoleKey }) =>
    request<User & { emailSent: boolean }>('POST', '/admin/users', { body }),
  updateAdminUser: (id: string, body: { name: string; email: string }) =>
    request<User>('PATCH', `/admin/users/${id}`, { body }),
  setUserBlocked: (id: string, blocked: boolean, reason: string) =>
    request<User>('POST', `/admin/users/${id}/${blocked ? 'block' : 'unblock'}`, {
      body: { reason },
    }),
  softDeleteUser: (id: string, reason: string) =>
    request<void>('DELETE', `/admin/users/${id}`, { body: { reason } }),
  restoreUser: (id: string) => request<User>('POST', `/admin/users/${id}/restore`),
  /** Ends the old password at once, and emails a link to choose a new one. */
  forcePasswordReset: (id: string) =>
    request<{ emailSent: boolean }>('POST', `/admin/users/${id}/force-reset`),
  revokeUserSessions: (id: string) =>
    request<{ revoked: number }>('POST', `/admin/users/${id}/revoke-sessions`),
  listAuditLogs: (query: { page: number; limit: number }) =>
    request<PageResponse<AuditLogEntry>>('GET', '/admin/audit-logs', { query }),
  exportAuditLogs: () => request<string>('GET', '/admin/audit-logs/export', { asText: true }),
};

/** So "paid this month" rolls over at the person's own midnight. */
export function deviceTimezone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
}
