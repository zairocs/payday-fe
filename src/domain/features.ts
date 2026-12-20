import { LoanDirection, LoanStatus, WaitItemStatus } from './enums';
import { Loan, RecurringExpense, SinkingFund, WaitItem } from './types';

export const WAIT_QUEUE_DAYS = 7;

export function getMonthKey(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

/** Recurring expense is due when active, dayOfMonth <= today's UTC day, and not yet logged this month. */
export function isRecurringDue(
  item: Pick<RecurringExpense, 'dayOfMonth' | 'lastLoggedMonthKey' | 'isActive' | 'deletedAt'>,
  now: Date = new Date(),
): boolean {
  if (!item.isActive || item.deletedAt !== null) return false;
  const currentMonthKey = getMonthKey(now);
  if (item.lastLoggedMonthKey === currentMonthKey) return false;
  return now.getUTCDate() >= item.dayOfMonth;
}

export function getDueRecurringExpenses(
  items: RecurringExpense[],
  now: Date = new Date(),
): RecurringExpense[] {
  return items.filter((item) => isRecurringDue(item, now));
}

export function calculateCostPerUseMinor(priceMinor: number, expectedUses: number): number {
  const uses = Math.max(1, Math.floor(expectedUses));
  return Math.round(priceMinor / uses);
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

/** Months between now and dueMonth (YYYY-MM), minimum 1. */
export function getMonthsLeft(dueMonth: string, now: Date = new Date()): number {
  const [yearStr, monthStr] = dueMonth.split('-');
  const dueYear = Number(yearStr);
  const dueMonthNum = Number(monthStr);
  if (!Number.isFinite(dueYear) || !Number.isFinite(dueMonthNum)) {
    return 1;
  }
  const diff = (dueYear - now.getUTCFullYear()) * 12 + (dueMonthNum - (now.getUTCMonth() + 1));
  return Math.max(1, diff);
}

export function calculateSinkingFundMonthlyNeedMinor(
  fund: Pick<SinkingFund, 'targetMinor' | 'savedMinor' | 'dueMonth'>,
  now: Date = new Date(),
): number {
  const remaining = Math.max(0, fund.targetMinor - fund.savedMinor);
  if (remaining === 0) return 0;
  const monthsLeft = getMonthsLeft(fund.dueMonth, now);
  return Math.ceil(remaining / monthsLeft);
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
