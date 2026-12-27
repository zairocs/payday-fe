import { expect, it } from 'vitest';
import type { Expense } from '@/domain';
import { monthlySpending } from '@/features/dashboard/summary';

const spent = (occurredAt: string, amountMinor: number) => ({ occurredAt, amountMinor }) as Expense;

it('adds spending up by month, keeping empty months and leaving out credits', () => {
  const expenses = [
    spent('2026-11-30T10:00:00Z', 100),
    spent('2026-11-02T10:00:00Z', 50),
    spent('2027-01-31T10:00:00Z', 70),
    spent('2027-01-01T10:00:00Z', -30),
  ];
  expect(
    monthlySpending('2026-11-28T09:00:00Z', expenses, new Date('2027-02-01T00:00:00Z')),
  ).toEqual([
    { day: '2026-11-01', amountMinor: 150 },
    { day: '2026-12-01', amountMinor: 0 },
    { day: '2027-01-01', amountMinor: 70 },
    { day: '2027-02-01', amountMinor: 0 },
  ]);
});
