import { LoanDirection, LoanStatus, WaitItemStatus } from './enums';
import { Loan, RecurringExpense, SinkingFund, WaitItem } from './types';

export const WAIT_QUEUE_DAYS = 7;

/** The YYYY-MM month on this device, so months roll over at the user's own midnight. */
export function getMonthKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

/** Recurring expense is due when active, dayOfMonth <= today's day, and not yet logged this month. */
export function isRecurringDue(
  item: Pick<RecurringExpense, 'dayOfMonth' | 'lastLoggedMonthKey' | 'isActive' | 'deletedAt'>,
  now: Date = new Date(),
): boolean {
  if (!item.isActive || item.deletedAt !== null) return false;
  const currentMonthKey = getMonthKey(now);
  if (item.lastLoggedMonthKey === currentMonthKey) return false;
  return now.getDate() >= item.dayOfMonth;
}

export function getDueRecurringExpenses(
  items: RecurringExpense[],
  now: Date = new Date(),
): RecurringExpense[] {
  return items.filter((item) => isRecurringDue(item, now));
}

export function computeWaitUntil(createdAt: Date = new Date()): Date {
  return new Date(createdAt.getTime() + WAIT_QUEUE_DAYS * 24 * 60 * 60 * 1000);
}

export function isWaitPeriodComplete(waitUntilIso: string, now: Date = new Date()): boolean {
  return now.getTime() >= new Date(waitUntilIso).getTime();
}

export function getWaitDaysRemaining(waitUntilIso: string, now: Date = new Date()): number {
  const diffMs = new Date(waitUntilIso).getTime() - now.getTime();
  if (diffMs <= 0) return 0;
  return Math.ceil(diffMs / (24 * 60 * 60 * 1000));
}

export function calculateSavedByWaitingMinor(
  items: Pick<WaitItem, 'priceMinor' | 'status' | 'deletedAt'>[],
): number {
  return items
    .filter((item) => item.deletedAt === null && item.status === WaitItemStatus.DROPPED)
    .reduce((sum, item) => sum + item.priceMinor, 0);
}

/** Whole calendar months from now to dueMonth (YYYY-MM). Zero this month, negative once it has passed. */
export function getMonthsUntil(dueMonth: string, now: Date = new Date()): number {
  const [yearStr, monthStr] = dueMonth.split('-');
  const dueYear = Number(yearStr);
  const dueMonthNum = Number(monthStr);
  if (!Number.isFinite(dueYear) || !Number.isFinite(dueMonthNum)) {
    return 0;
  }
  return (dueYear - now.getFullYear()) * 12 + (dueMonthNum - (now.getMonth() + 1));
}

/** Months to spread the remaining savings over, minimum 1. */
export function getMonthsLeft(dueMonth: string, now: Date = new Date()): number {
  return Math.max(1, getMonthsUntil(dueMonth, now));
}

type FundProgress = Pick<
  SinkingFund,
  'targetMinor' | 'savedMinor' | 'dueMonth' | 'contributedMonthKey' | 'contributedMinor'
>;

export function getContributedThisMonthMinor(
  fund: Pick<SinkingFund, 'contributedMonthKey' | 'contributedMinor'>,
  now: Date = new Date(),
): number {
  return fund.contributedMonthKey === getMonthKey(now) ? (fund.contributedMinor ?? 0) : 0;
}

/**
 * What to set aside each month. Worked out from the balance at the start of this month, so adding
 * this month's amount doesn't lower it.
 */
export function calculateSinkingFundMonthlyNeedMinor(
  fund: FundProgress,
  now: Date = new Date(),
): number {
  if (fund.savedMinor >= fund.targetMinor) return 0;
  const savedBefore = fund.savedMinor - getContributedThisMonthMinor(fund, now);
  return Math.ceil((fund.targetMinor - savedBefore) / getMonthsLeft(fund.dueMonth, now));
}

/** What is still to be added this month. Zero once this month's amount is in. */
export function getSinkingFundDueThisMonthMinor(
  fund: FundProgress,
  now: Date = new Date(),
): number {
  const due =
    calculateSinkingFundMonthlyNeedMinor(fund, now) - getContributedThisMonthMinor(fund, now);
  return Math.max(0, Math.min(due, fund.targetMinor - fund.savedMinor));
}

export function getTotalSinkingMonthlyNeedMinor(
  funds: SinkingFund[],
  now: Date = new Date(),
): number {
  return funds
    .filter((f) => f.deletedAt === null)
    .reduce((sum, f) => sum + calculateSinkingFundMonthlyNeedMinor(f, now), 0);
}

export function getLoanRemainingMinor(
  loan: Pick<Loan, 'principalMinor' | 'repaidMinor'>,
): number {
  return Math.max(0, loan.principalMinor - loan.repaidMinor);
}

export function calculateLoanTotalsMinor(
  loans: Pick<Loan, 'direction' | 'principalMinor' | 'repaidMinor' | 'status' | 'deletedAt'>[],
): { owedToYouMinor: number; youOweMinor: number } {
  let owedToYouMinor = 0;
  let youOweMinor = 0;

  for (const loan of loans) {
    if (loan.deletedAt !== null || loan.status === LoanStatus.SETTLED) continue;
    const remaining = getLoanRemainingMinor(loan);
    if (loan.direction === LoanDirection.LENT) {
      owedToYouMinor += remaining;
    } else {
      youOweMinor += remaining;
    }
  }

  return { owedToYouMinor, youOweMinor };
}
