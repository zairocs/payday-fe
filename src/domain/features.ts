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
  | 'targetMinor'
  | 'savedMinor'
  | 'dueMonth'
  | 'contributionMinor'
  | 'everyMonths'
  | 'contributedMonthKey'
  | 'contributedMinor'
>;

/** What was already added in the current month, or in the last 12 months for a yearly amount. */
export function getContributedThisPeriodMinor(
  fund: Pick<SinkingFund, 'contributedMonthKey' | 'contributedMinor' | 'everyMonths'>,
  now: Date = new Date(),
): number {
  if (!fund.contributedMonthKey) return 0;
  const monthsAgo = -getMonthsUntil(fund.contributedMonthKey, now);
  return monthsAgo < (fund.everyMonths ?? 1) ? (fund.contributedMinor ?? 0) : 0;
}

/**
 * What to add each month, or each year for a yearly fund. Worked out from the balance at the start
 * of the period, so adding the amount doesn't lower it.
 */
export function getFundContributionMinor(fund: FundProgress, now: Date = new Date()): number {
  if (fund.savedMinor >= fund.targetMinor) return 0;
  const needed = fund.targetMinor - fund.savedMinor + getContributedThisPeriodMinor(fund, now);
  if (fund.dueMonth) return Math.ceil(needed / getMonthsLeft(fund.dueMonth, now));
  return Math.min(needed, fund.contributionMinor ?? 0);
}

/** The same per month. A yearly amount counts as a twelfth. */
export function calculateSinkingFundMonthlyNeedMinor(
  fund: FundProgress,
  now: Date = new Date(),
): number {
  return Math.ceil(getFundContributionMinor(fund, now) / (fund.everyMonths ?? 1));
}

/** What is still to be added now. Zero once this month's or year's amount is in. */
export function getSinkingFundDueNowMinor(fund: FundProgress, now: Date = new Date()): number {
  const due = getFundContributionMinor(fund, now) - getContributedThisPeriodMinor(fund, now);
  return Math.max(0, Math.min(due, fund.targetMinor - fund.savedMinor));
}

/**
 * The month (YYYY-MM) the fund is meant to be full. For a fixed amount, that's when the last
 * payment lands if each one is made on time, starting now or when the next is due.
 */
export function getFundReadyMonth(fund: FundProgress, now: Date = new Date()): string {
  if (fund.dueMonth) return fund.dueMonth;
  const every = fund.everyMonths ?? 1;
  const dueNow = getSinkingFundDueNowMinor(fund, now);
  const left = fund.targetMinor - fund.savedMinor - dueNow;
  const later = left > 0 ? Math.ceil(left / Math.max(1, fund.contributionMinor ?? 1)) : 0;
  if (later === 0) return getMonthKey(now);
  const from = dueNow > 0 || !fund.contributedMonthKey ? getMonthKey(now) : fund.contributedMonthKey;
  return addMonths(from, later * every);
}

function addMonths(monthKey: string, months: number): string {
  const [year, month] = monthKey.split('-').map(Number) as [number, number];
  const total = year * 12 + month - 1 + months;
  return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, '0')}`;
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
