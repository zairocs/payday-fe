import type { RecurringExpense } from '@/domain';
import { localMonthKey } from '@/lib/date';

export interface BillDue {
  date: Date;
  paid: boolean;
  /** Days from today to the due day this month. Negative once it has passed. */
  daysAway: number;
  label: string;
}

const DAY_MS = 86_400_000;

/** Where a bill stands in the current calendar month, going by the date on this device. */
export function getBillDue(bill: RecurringExpense, now: Date = new Date()): BillDue {
  const year = now.getFullYear();
  const month = now.getMonth();
  const date = new Date(Date.UTC(year, month, bill.dayOfMonth));
  const daysAway = Math.round((date.getTime() - Date.UTC(year, month, now.getDate())) / DAY_MS);
  return {
    date,
    daysAway,
    paid: bill.lastLoggedMonthKey === localMonthKey(now),
    label: dueLabel(daysAway),
  };
}

function dueLabel(daysAway: number): string {
  if (daysAway === 0) return 'Due today';
  if (daysAway === 1) return 'Due tomorrow';
  if (daysAway > 1) return `Due in ${daysAway} days`;
  return daysAway === -1 ? 'Was due yesterday' : `Was due ${-daysAway} days ago`;
}
