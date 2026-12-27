import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Pencil, Trash2 } from 'lucide-react';
import { calculateSafeToSpendMinor, formatMoney, type Expense } from '@/domain';
import { apiClient } from '@/lib/api/client';
import { refreshBudget } from '@/lib/api/refreshBudget';
import { cn } from '@/lib/utils';
import { useAuthStore } from '@/store/authStore';
import { Button } from '@/components/ui/button';
import { IconButton } from '@/components/shared/IconButton';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { DataTable, type Column } from '@/components/shared/DataTable';
import { Modal } from '@/components/shared/Modal';
import { Money } from '@/components/shared/Money';
import { PageHeader } from '@/components/shared/PageHeader';
import { PageSkeleton } from '@/components/shared/PageSkeleton';
import { Panel } from '@/components/shared/Panel';
import { SearchInput } from '@/components/shared/SearchInput';
import { Select } from '@/components/shared/Select';
import { StatStrip } from '@/components/shared/StatStrip';
import { EmptyState, ErrorState } from '@/components/shared/States';
import { ExpenseForm } from '@/features/expenses/components/ExpenseForm';

const ALL = 'ALL';

export function ExpensesPage() {
  const user = useAuthStore((s) => s.user);
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [bucketFilter, setBucketFilter] = useState(ALL);
  const [editing, setEditing] = useState<Expense | null>(null);
  const [deleting, setDeleting] = useState<Expense | null>(null);
  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiClient.deleteExpense(id),
    onSuccess: () => {
      // Deleting can also mark a bill unpaid, or change a fund or the wait queue.
      refreshBudget(queryClient, user?.id, 'recurring', 'sinkingFunds', 'waitQueue');
      toast.success('Expense deleted');
    },
    onError: (err: Error) => toast.error(err.message),
  });
  const { data, isError, refetch } = useQuery({
    queryKey: ['dashboard', user?.id],
    queryFn: () => apiClient.getDashboard(),
    enabled: Boolean(user),
  });

  if (isError) return <ErrorState title="Your expenses didn’t load" onRetry={() => refetch()} />;
  if (!data) {
    return <PageSkeleton label="Loading expenses" action={false} stats={3} toolbar rows={5} />;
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

  const query = search.trim().toLowerCase();
  const shown = expenses.filter(
    (e) =>
      (bucketFilter === ALL || e.bucketId === bucketFilter) &&
      title(e).toLowerCase().includes(query),
  );

  const actions = (e: Expense) =>
    e.relatedLoanId ? (
      <Button asChild variant="ghost" size="sm">
        <Link to="/loans">See loans</Link>
      </Button>
    ) : (
      <div className="flex justify-end gap-1">
        {!e.relatedFundId && (
          <IconButton label={`Edit ${title(e)}`} onClick={() => setEditing(e)} icon={Pencil} />
        )}
        <IconButton
          variant="ghost-destructive"
          label={`Delete ${title(e)}`}
          onClick={() => setDeleting(e)}
          icon={Trash2}
        />
      </div>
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
    {
      header: 'Actions',
      hideHeader: true,
      className: 'w-px whitespace-nowrap pl-4 text-right',
      cell: actions,
    },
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

      <Panel
        title="All expenses"
        action={
          expenses.length > 0 && (
            <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
              <Select
                aria-label="Bucket"
                className="sm:w-44 lg:h-10"
                options={[
                  { value: ALL, label: 'All buckets' },
                  ...buckets.map((b) => ({ value: b.id, label: b.name })),
                ]}
                value={bucketFilter}
                onChange={setBucketFilter}
                onClear={bucketFilter === ALL ? undefined : () => setBucketFilter(ALL)}
                clearLabel="Clear bucket"
              />
              <SearchInput
                label="Search expenses"
                placeholder="Search by note"
                value={search}
                onChange={setSearch}
              />
            </div>
          )
        }
      >
        {expenses.length === 0 ? (
          <EmptyState
            title="No expenses yet"
            description="Expenses you add this month will show here, newest first."
          />
        ) : shown.length === 0 ? (
          <EmptyState
            title="No expenses match"
            description="Try another note, or show every bucket."
            action={
              <Button
                variant="outline"
                onClick={() => {
                  setSearch('');
                  setBucketFilter(ALL);
                }}
              >
                Show all expenses
              </Button>
            }
          />
        ) : (
          <DataTable
            key={`${bucketFilter} ${query}`}
            label="Expenses"
            columns={columns}
            rows={shown}
            rowKey={(e) => e.id}
            card={(e) => (
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <p className="break-words font-medium">{title(e)}</p>
                  <p className="mt-0.5 text-sm text-muted-foreground">
                    {bucket(e)}, {date(e)}
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  <span className="money">{amount(e)}</span>
                  <div className="-mr-3 mt-1">{actions(e)}</div>
                </div>
              </div>
            )}
          />
        )}
      </Panel>

      <Modal open={editing !== null} onClose={() => setEditing(null)} title="Edit expense">
        {editing && <ExpenseForm expense={editing} onDone={() => setEditing(null)} />}
      </Modal>
      <ConfirmDialog
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        title={`Delete ${deleting ? title(deleting) : 'expense'}?`}
        description={deleting ? deleteEffect(deleting) : ''}
        confirmLabel="Delete expense"
        destructive
        loadingText="Deleting…"
        onConfirm={async () => deleting && deleteMutation.mutateAsync(deleting.id)}
      />
    </div>
  );
}

/** Says what else changes, since some expenses were logged from another screen. */
function deleteEffect(expense: Expense): string {
  const back = 'The amount goes back into its bucket';
  if (expense.relatedRecurringId) return `${back}, and the bill is marked as not paid.`;
  if (expense.relatedWaitItemId) return `${back}, and the item returns to your wait queue.`;
  if (expense.relatedFundId) return `${back}, and comes out of the sinking fund.`;
  return `${back}. This can’t be undone.`;
}
