import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { formatMoney } from '@/domain';
import { apiClient } from '@/lib/api/client';
import { cn } from '@/lib/utils';
import { useAuthStore } from '@/store/authStore';
import { DailyChart } from '@/components/charts/DailyChart';
import { PlainTable, type Column } from '@/components/ui/DataTable';
import { SelectField } from '@/components/ui/Field';
import { Meter } from '@/components/ui/Meter';
import { Money } from '@/components/ui/Money';
import { PageHeader } from '@/components/ui/PageHeader';
import { PageSkeleton } from '@/components/ui/PageSkeleton';
import { Panel } from '@/components/ui/Panel';
import { StatStrip } from '@/components/ui/StatStrip';
import { EmptyState, ErrorState } from '@/components/ui/States';
import { dailySpending, summariseBuckets, type BucketSummary } from '@/features/dashboard/summary';

export function ReportsPage() {
  const user = useAuthStore((s) => s.user);
  const [monthId, setMonthId] = useState('');
  const { data, isError, refetch } = useQuery({
    queryKey: ['reports', user?.id],
    queryFn: () => apiClient.getReportsData(user!.id),
    enabled: Boolean(user),
  });

  if (isError) return <ErrorState title="Your reports didn’t load" onRetry={() => refetch()} />;
  if (!data) return <PageSkeleton label="Loading reports" />;

  const months = [...data.budgetMonths].sort((a, b) => b.startedAt.localeCompare(a.startedAt));
  const month = months.find((m) => m.id === monthId) ?? months.find((m) => m.isActive) ?? months[0];

  if (!month) {
    return (
      <div className="space-y-4 md:space-y-5">
        <PageHeader title="Reports" description="Where your money went." />
        <Panel>
          <EmptyState
            title="No reports yet"
            description="Record a salary on the dashboard. Your spending for that month will show here."
          />
        </Panel>
      </div>
    );
  }

  const locale = user?.locale ?? 'en-US';
  const { currency } = month;
  const money = (minor: number) => formatMoney(minor, currency, locale);
  const expenses = data.expenses.filter((e) => e.budgetMonthId === month.id);
  const buckets = summariseBuckets(
    data.allocations.filter((a) => a.budgetMonthId === month.id),
    expenses,
  );
  const spend = buckets.filter((b) => !b.locked);
  const lockedMinor = buckets.filter((b) => b.locked).reduce((sum, b) => sum + b.allocatedMinor, 0);
  // Spending can also come out of locked buckets, so totals and shares cover every bucket.
  const spentFrom = buckets
    .filter((b) => b.spentMinor > 0)
    .sort((a, b) => b.spentMinor - a.spentMinor);
  const spentMinor = buckets.reduce((sum, b) => sum + b.spentMinor, 0);
  const shareTotal = spentFrom.reduce((sum, b) => sum + b.spentMinor, 0);
  const days = dailySpending(month, expenses, month.endedAt ? new Date(month.endedAt) : undefined);

  const used = (b: BucketSummary) => (b.spentMinor / Math.max(1, b.allocatedMinor)) * 100;
  const over = (b: BucketSummary) => b.remainingMinor < 0;
  const columns: Column<BucketSummary>[] = [
    { header: 'Bucket', cell: (b) => <span className="font-medium">{b.name}</span> },
    { header: 'Planned', numeric: true, cell: (b) => money(b.allocatedMinor) },
    {
      header: 'Spent',
      numeric: true,
      cell: (b) => (
        <span className={cn('font-semibold', over(b) && 'text-destructive')}>
          {money(b.spentMinor)}
        </span>
      ),
    },
    {
      header: 'Share used',
      className: 'w-[30%] pl-8',
      cell: (b) => (
        <div className="flex items-center gap-3">
          <Meter percent={used(b)} label={`${b.name}: share used`} />
          <span className={cn('money w-12 shrink-0 text-right', over(b) && 'text-destructive')}>
            {Math.round(used(b))}%
          </span>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4 md:space-y-5">
      <PageHeader
        title="Reports"
        description={`Where your money went in ${month.label}.`}
        action={
          months.length > 1 && (
            <div className="w-full sm:w-56">
              <SelectField
                label="Month"
                value={month.id}
                onChange={setMonthId}
                options={months.map((m) => ({ value: m.id, label: m.label }))}
              />
            </div>
          )
        }
      />

      <StatStrip
        label="Month totals"
        stats={[
          {
            label: 'Salary',
            value: <Money amountMinor={month.incomeMinor} currency={currency} locale={locale} />,
          },
          {
            label: 'Set aside',
            value: <Money amountMinor={lockedMinor} currency={currency} locale={locale} />,
          },
          {
            label: 'Spent',
            value: <Money amountMinor={spentMinor} currency={currency} locale={locale} />,
          },
          {
            label: 'Left to spend',
            value: (
              <Money
                amountMinor={spend.reduce((sum, b) => sum + b.remainingMinor, 0)}
                currency={currency}
                locale={locale}
              />
            ),
          },
        ]}
      />

      <div className="grid gap-4 md:gap-5 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <Panel title="Daily spending">
          <div className="px-4 pb-5 md:px-5">
            {spentFrom.length === 0 ? (
              <p className="py-14 text-center text-sm text-muted-foreground">
                Nothing spent this month.
              </p>
            ) : (
              <div className="h-64">
                <DailyChart days={days} currency={currency} locale={locale} />
              </div>
            )}
          </div>
        </Panel>
        <Panel title="Where it went" description="Share of spending">
          <div className="px-4 pb-5 md:px-5">
            {spentFrom.length === 0 ? (
              <p className="py-10 text-center text-sm text-muted-foreground">
                Buckets you spend from will show here.
              </p>
            ) : (
              <ul className="space-y-4 text-sm">
                {spentFrom.map((b) => {
                  const share = (b.spentMinor / shareTotal) * 100;
                  return (
                    <li key={b.id}>
                      <div className="mb-1.5 flex justify-between gap-4">
                        <span className="min-w-0 break-words">{b.name}</span>
                        <span className="money shrink-0 font-semibold">{Math.round(share)}%</span>
                      </div>
                      <Meter percent={share} label={`${b.name}: share of spending`} />
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </Panel>
      </div>

      <Panel title="Planned and spent">
        <PlainTable
          label="Planned and spent by bucket"
          columns={columns}
          rows={buckets}
          rowKey={(b) => b.id}
          card={(b) => (
            <>
              <div className="flex justify-between gap-4">
                <span className="min-w-0 break-words font-medium">{b.name}</span>
                <span className={cn('money shrink-0', over(b) && 'text-destructive')}>
                  {Math.round(used(b))}% used
                </span>
              </div>
              <Meter className="my-2.5" percent={used(b)} label={`${b.name}: share used`} />
              <p className="money text-sm text-muted-foreground">
                {money(b.spentMinor)} of {money(b.allocatedMinor)}
              </p>
            </>
          )}
        />
      </Panel>
    </div>
  );
}
