import { BucketType, getBucketSpentMinor } from '@/domain';
import type { BucketAllocation, BudgetMonth, Expense } from '@/domain';

const DAY_MS = 86_400_000;

export interface BucketSummary {
  id: string;
  name: string;
  percentage: number;
  locked: boolean;
  transferred: boolean;
  allocatedMinor: number;
  spentMinor: number;
  remainingMinor: number;
}

export function summariseBuckets(
  allocations: BucketAllocation[],
  expenses: Expense[],
): BucketSummary[] {
  return allocations.map((a) => {
    const spentMinor = getBucketSpentMinor(a.bucketId, expenses);
    return {
      id: a.bucketId,
      name: a.bucketName,
      percentage: a.percentage,
      locked: a.bucketType === BucketType.LOCKED,
      transferred: a.transferred,
      allocatedMinor: a.allocatedMinor,
      spentMinor,
      remainingMinor: a.allocatedMinor - spentMinor,
    };
  });
}

/** Spend per day since payday, including days with none. Credits are left out. */
export function dailySpending(
  month: BudgetMonth,
  expenses: Expense[],
  now: Date = new Date(),
): Array<{ day: string; amountMinor: number }> {
  const totals = new Map<string, number>();
  for (const e of expenses) {
    if (e.amountMinor <= 0) continue;
    const day = e.occurredAt.slice(0, 10);
    totals.set(day, (totals.get(day) ?? 0) + e.amountMinor);
  }
  const days: Array<{ day: string; amountMinor: number }> = [];
  const start = Date.parse(`${month.startedAt.slice(0, 10)}T00:00:00Z`);
  for (let t = start; t <= now.getTime(); t += DAY_MS) {
    const day = new Date(t).toISOString().slice(0, 10);
    days.push({ day, amountMinor: totals.get(day) ?? 0 });
  }
  return days;
}

export function daysSince(iso: string, now: Date = new Date()): number {
  return Math.max(0, Math.floor((now.getTime() - Date.parse(iso)) / DAY_MS));
}
