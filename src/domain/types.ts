import {
  AuditAction,
  BucketType,
  LoanDirection,
  LoanStatus,
  PermissionKey,
  RoleKey,
  UserStatus,
  WaitItemStatus,
} from './enums';

/** UUID string (v7 preferred in Phase 2, v4 generated with crypto.randomUUID() in Phase 1). */
export type UUID = string;

/** UTC ISO 8601 timestamp string. */
export type IsoTimestamp = string;

/** ISO 4217 3-letter currency code (e.g. USD, EUR, PKR, GBP). */
export type CurrencyCode = string;

/** Money stored strictly as integer minor units (e.g. cents) + ISO 4217 currency code. */
export interface Money {
  amountMinor: number;
  currency: CurrencyCode;
}

/** Standard audit, soft-delete, and optimistic concurrency fields on every entity. */
export interface BaseEntity {
  id: UUID;
  createdAt: IsoTimestamp;
  updatedAt: IsoTimestamp;
  createdBy: UUID | null;
  updatedBy: UUID | null;
  deletedAt: IsoTimestamp | null;
  deletedBy: UUID | null;
  version: number;
}

/** Fixed, documented UUIDs for seeded RBAC roles. */
export const ROLE_IDS = {
  SUPER_ADMIN: '018f0000-0000-7000-8000-000000000001',
  USER: '018f0000-0000-7000-8000-000000000002',
} as const;

export interface Role extends BaseEntity {
  key: RoleKey;
  name: string;
  description: string;
}

export interface Permission extends BaseEntity {
  key: PermissionKey;
  description: string;
}

export interface RolePermission {
  roleId: UUID;
  permissionId: UUID;
}

export interface User extends BaseEntity {
  email: string; // Always stored lowercase
  name: string;
  avatarUrl: string | null;
  roleId: UUID;
  status: UserStatus;
  currency: CurrencyCode;
  locale: string;
  timezone: string;
  waitThresholdMinor: number;
  onboardingCompleted: boolean;
  lastLoginAt: IsoTimestamp | null;
  blockedReason: string | null;
  deletedReason: string | null;
  /** Resolved at API boundary or via RBAC lookup; never trust from client input. */
  roleKey?: RoleKey;
  permissions?: PermissionKey[];
}

export interface Bucket extends BaseEntity {
  userId: UUID;
  name: string;
  percentage: number; // 0..100, sum across user's active buckets must equal 100
  type: BucketType;
  color: string;
  sortOrder: number;
  isDefaultSinking?: boolean;
}

export interface BudgetMonth extends BaseEntity {
  userId: UUID;
  label: string;
  startedAt: IsoTimestamp;
  endedAt: IsoTimestamp | null;
  incomeMinor: number;
  /** Left from the month before and added to a locked bucket, on top of the salary. */
  carriedOverMinor?: number;
  carriedOverTo?: UUID | null;
  currency: CurrencyCode;
  isActive: boolean;
}

export interface BucketAllocation extends BaseEntity {
  userId: UUID;
  budgetMonthId: UUID;
  bucketId: UUID;
  bucketName: string;
  bucketType: BucketType;
  percentage: number;
  allocatedMinor: number;
  currency: CurrencyCode;
  transferred: boolean; // Used for payday transfer checklist on LOCKED buckets
  transferredAt: IsoTimestamp | null;
}

export interface Expense extends BaseEntity {
  userId: UUID;
  budgetMonthId: UUID;
  bucketId: UUID;
  amountMinor: number; // Positive = spend, negative = credit (e.g. loan repayment)
  currency: CurrencyCode;
  note: string;
  occurredAt: IsoTimestamp;
  isCredit: boolean;
  relatedLoanId: UUID | null;
  relatedRecurringId: UUID | null;
  relatedWaitItemId: UUID | null;
  /** Set when money was added to a sinking fund. */
  relatedFundId?: UUID | null;
}

export interface RecurringExpense extends BaseEntity {
  userId: UUID;
  name: string;
  amountMinor: number;
  currency: CurrencyCode;
  dayOfMonth: number; // 1..28
  bucketId: UUID;
  lastLoggedMonthKey: string | null; // YYYY-MM UTC to guarantee once per calendar month
  isActive: boolean;
}

export interface WaitItem extends BaseEntity {
  userId: UUID;
  name: string;
  priceMinor: number;
  currency: CurrencyCode;
  bucketId: UUID;
  status: WaitItemStatus;
  waitUntil: IsoTimestamp; // createdAt + 7 days
  resolvedAt: IsoTimestamp | null;
}

export interface SinkingFund extends BaseEntity {
  userId: UUID;
  name: string;
  targetMinor: number;
  savedMinor: number;
  currency: CurrencyCode;
  /** YYYY-MM to be ready by. Null when a fixed amount is added instead. */
  dueMonth: string | null;
  /** The fixed amount, and how often it's added: every month or every year. */
  contributionMinor?: number | null;
  everyMonths?: 1 | 12 | null;
  /** The month of the latest contribution, and how much was added in it. */
  contributedMonthKey?: string;
  contributedMinor?: number;
  bucketId: UUID;
}

export interface Loan extends BaseEntity {
  userId: UUID;
  direction: LoanDirection;
  person: string;
  principalMinor: number;
  repaidMinor: number;
  currency: CurrencyCode;
  bucketId: UUID;
  note: string;
  status: LoanStatus;
  settledAt: IsoTimestamp | null;
}

export interface LoanRepayment extends BaseEntity {
  userId: UUID;
  loanId: UUID;
  budgetMonthId: UUID;
  bucketId: UUID;
  amountMinor: number;
  currency: CurrencyCode;
  note: string;
  repaidAt: IsoTimestamp;
}

export interface BucketTransfer extends BaseEntity {
  userId: UUID;
  budgetMonthId: UUID;
  fromBucketId: UUID;
  toBucketId: UUID;
  amountMinor: number;
  currency: CurrencyCode;
  reason: string;
  transferredAt: IsoTimestamp;
}

export interface UserSession extends BaseEntity {
  userId: UUID;
  device: string;
  ipAddress: string;
  userAgent: string;
  lastActiveAt: IsoTimestamp;
  expiresAt: IsoTimestamp;
  revokedAt: IsoTimestamp | null;
  isCurrent?: boolean;
}

export interface AuditLogEntry {
  id: UUID;
  actorId: UUID | null;
  actorEmail: string;
  action: AuditAction;
  targetUserId: UUID | null;
  targetEmail: string | null;
  reason: string | null;
  ipAddress: string;
  device: string;
  metadata: Record<string, unknown>;
  createdAt: IsoTimestamp;
}

export interface SupportAccessGrant extends BaseEntity {
  adminId: UUID;
  targetUserId: UUID;
  reason: string;
  startedAt: IsoTimestamp;
  expiresAt: IsoTimestamp;
  endedAt: IsoTimestamp | null;
}

export interface SuggestedBucketTemplate {
  name: string;
  percentage: number;
  type: BucketType;
  color: string;
  isDefaultSinking?: boolean;
}

export const SUGGESTED_BUCKET_TEMPLATE: SuggestedBucketTemplate[] = [
  { name: 'Living', percentage: 30, type: BucketType.SPEND, color: '#0ea5e9' },
  { name: 'Investing', percentage: 30, type: BucketType.LOCKED, color: '#10b981' },
  { name: 'Business fund', percentage: 15, type: BucketType.LOCKED, color: '#6366f1' },
  {
    name: 'Sinking funds',
    percentage: 10,
    type: BucketType.LOCKED,
    color: '#f59e0b',
    isDefaultSinking: true,
  },
  { name: 'Charity', percentage: 3, type: BucketType.SPEND, color: '#ec4899' },
  { name: 'Learning', percentage: 4, type: BucketType.SPEND, color: '#8b5cf6' },
  { name: 'Fun', percentage: 8, type: BucketType.SPEND, color: '#f97316' },
];
