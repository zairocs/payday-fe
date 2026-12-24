import { useQuery } from '@tanstack/react-query';
import { calculateSafeToSpendMinor, formatMoney, type Expense } from '@/domain';
import { apiClient } from '@/lib/api/client';
import { cn } from '@/lib/utils';
import { useAuthStore } from '@/store/authStore';
import { DataTable, type Column } from '@/components/ui/DataTable';
import { Money } from '@/components/ui/Money';
import { PageHeader } from '@/components/ui/PageHeader';
import { Panel } from '@/components/ui/Panel';
import { StatStrip } from '@/components/ui/StatStrip';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/States';

export function ExpensesPage() {
  const user = useAuthStore((s) => s.user);
  const { data, isError, refetch } = useQuery({
    queryKey: ['dashboard', user?.id],
    queryFn: () => apiClient.getDashboard(user!.id),
    enabled: Boolean(user),
  });

  if (isError) return <ErrorState title="Your expenses didn’t load" onRetry={() => refetch()} />;
  if (!data) {
    return (
      <div className="space-y-5" role="status" aria-label="Loading expenses">
        <Skeleton className="h-14" />
        <Skeleton className="h-20" />
        <Skeleton className="h-64" />
      </div>
    );
  }

  const { activeMonth, allocations, buckets, expenses } = data;
  const currency = activeMonth?.currency ?? user?.currency ?? 'PKR';
  const locale = user?.locale ?? 'en-US';
  const bucketNames = new Map(buckets.map((b) => [b.id, b.name]));
  const spentMinor = expenses.reduce((sum, e) => sum + e.amountMinor, 0);

  const title = (e: Expense) => e.note || 'No note';
  const bucket = (e: Expense) => bucketNames.get(e.bucketId) ?? 'Removed bucket';
  const date = (e: Expense) =>
    new Date(e.occurredAt).toLocaleDateString(locale, {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      timeZone: 'UTC',
    });
  // Loan repayments are stored as negative expenses: money back into the bucket.
  const amount = (e: Expense) => (
    <span className={cn('font-semibold', e.amountMinor < 0 && 'text-success')}>
      {e.amountMinor < 0 && '+'}
      {formatMoney(Math.abs(e.amountMinor), e.currency, locale)}
    </span>
  );

  const columns: Column<Expense>[] = [
    {
      header: 'Date',
      className: 'w-40 whitespace-nowrap text-muted-foreground',
      cell: date,
    },
    { header: 'Note', className: 'break-words font-medium', cell: title },
    { header: 'Bucket', className: 'w-[24%]', cell: bucket },
    { header: 'Amount', numeric: true, cell: amount },
  ];

  return (
    <div className="space-y-4 md:space-y-5">
      <PageHeader title="Expenses" description={activeMonth?.label} />

      {activeMonth && (
        <StatStrip
          label="Spending this month"
          stats={[
            {
              label: 'Spent since payday',
              value: <Money amountMinor={spentMinor} currency={currency} locale={locale} />,
            },
            {
              label: 'Safe to spend',
              value: (
                <Money
                  amountMinor={calculateSafeToSpendMinor(allocations, expenses)}
                  currency={currency}
                  locale={locale}
                />
              ),
            },
            { label: 'Expenses', value: <span className="figure">{expenses.length}</span> },
          ]}
        />
      )}

      <Panel title="All expenses">
        {expenses.length === 0 ? (
          <EmptyState
            title="No expenses yet"
            description="Expenses you add this month will show here, newest first."
          />
        ) : (
          <DataTable
            label="Expenses"
            columns={columns}
            rows={expenses}
            rowKey={(e) => e.id}
            card={(e) => (
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <p className="break-words font-medium">{title(e)}</p>
                  <p className="mt-0.5 text-sm text-muted-foreground">
                    {bucket(e)}, {date(e)}
                  </p>
                </div>
                <span className="money shrink-0">{amount(e)}</span>
              </div>
            )}
          />
        )}
      </Panel>
    </div>
  );
}
