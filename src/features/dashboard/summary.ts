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

/** One row per bucket over several months. Pass the months newest first: the latest name is kept. */
export function combineBuckets(months: BucketSummary[][]): BucketSummary[] {
  const combined = new Map<string, BucketSummary>();
  for (const bucket of months.flat()) {
    const total = combined.get(bucket.id);
    if (!total) {
      combined.set(bucket.id, { ...bucket });
      continue;
    }
    total.allocatedMinor += bucket.allocatedMinor;
    total.spentMinor += bucket.spentMinor;
    total.remainingMinor += bucket.remainingMinor;
  }
  return [...combined.values()];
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

/** Spend per calendar month, including months with none. Each `day` is the 1st of its month. */
export function monthlySpending(
  startedAt: string,
  expenses: Expense[],
  now: Date = new Date(),
): Array<{ day: string; amountMinor: number }> {
  const totals = new Map<string, number>();
  for (const e of expenses) {
    if (e.amountMinor <= 0) continue;
    const day = `${e.occurredAt.slice(0, 7)}-01`;
    totals.set(day, (totals.get(day) ?? 0) + e.amountMinor);
  }
  const months: Array<{ day: string; amountMinor: number }> = [];
  const date = new Date(`${startedAt.slice(0, 7)}-01T00:00:00Z`);
  while (date <= now) {
    const day = date.toISOString().slice(0, 10);
    months.push({ day, amountMinor: totals.get(day) ?? 0 });
    date.setUTCMonth(date.getUTCMonth() + 1);
  }
  return months;
}

export function daysSince(iso: string, now: Date = new Date()): number {
  return Math.max(0, Math.floor((now.getTime() - Date.parse(iso)) / DAY_MS));
}
