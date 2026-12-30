import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { formatMoney, type RecurringExpense } from '@/domain';
import { apiClient } from '@/lib/api/client';
import { refreshBudget } from '@/lib/api/refreshBudget';
import { useIdempotencyKey } from '@/lib/api/useIdempotencyKey';
import { reload } from '@/lib/api/reload';
import { formatDate } from '@/lib/date';
import { useAuthStore } from '@/store/authStore';
import { Button } from '@/components/ui/button';
import { IconButton } from '@/components/shared/IconButton';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { DataTable, type Column } from '@/components/shared/DataTable';
import { Money } from '@/components/shared/Money';
import { PageHeader } from '@/components/shared/PageHeader';
import {
  HeaderSkeleton,
  PanelSkeleton,
  SkeletonPage,
  StatStripSkeleton,
} from '@/components/shared/PageSkeleton';
import { Skeleton } from '@/components/ui/skeleton';
import { Panel } from '@/components/shared/Panel';
import { StatStrip } from '@/components/shared/StatStrip';
import { EmptyState, ErrorState } from '@/components/shared/States';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { BillCalendar } from '@/features/recurring/components/BillCalendar';
import { BillDialog } from '@/features/recurring/components/BillDialog';
import { getBillDue } from '@/features/recurring/due';

export function RecurringPage() {
  const user = useAuthStore((s) => s.user);
  const queryClient = useQueryClient();
  const keyFor = useIdempotencyKey();
  const [form, setForm] = useState<{ open: boolean; bill: RecurringExpense | null }>({
    open: false,
    bill: null,
  });
  const [deleting, setDeleting] = useState<RecurringExpense | null>(null);

  const {
    data: bills,
    isError,
    refetch,
  } = useQuery({
    queryKey: ['recurring', user?.id],
    queryFn: () => apiClient.listRecurring(),
    enabled: Boolean(user),
  });
  const { data: buckets = [], isPending: bucketsLoading } = useQuery({
    queryKey: ['buckets', user?.id],
    queryFn: () => apiClient.getBuckets(),
    enabled: Boolean(user),
  });

  const payMutation = useMutation({
    mutationFn: (bill: RecurringExpense) =>
      // The version changes when a payment is undone, so paying again isn't taken for a retry.
      apiClient.payRecurring(bill.id, keyFor([bill.id, bill.version])),
    onSuccess: (_data, bill) => {
      refreshBudget(queryClient, user?.id, 'recurring');
      toast.success(`${bill.name} paid and added to expenses`);
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiClient.deleteRecurring(id),
    onSuccess: () => {
      reload(queryClient, ['recurring', user?.id]);
      toast.success('Bill deleted');
    },
    onError: (err: Error) => toast.error(err.message),
  });

  if (isError) return <ErrorState title="Your bills didn’t load" onRetry={() => refetch()} />;
  if (!bills || bucketsLoading) {
    return (
      <SkeletonPage label="Loading bills">
        <HeaderSkeleton />
        <StatStripSkeleton count={3} />
        <div className="grid items-start gap-4 md:gap-5 xl:grid-cols-[minmax(0,1fr)_22rem]">
          <PanelSkeleton rows={3} />
          <PanelSkeleton>
            <Skeleton className="mx-4 mb-5 h-64 md:mx-5" />
          </PanelSkeleton>
        </div>
      </SkeletonPage>
    );
  }

  const currency = bills[0]?.currency ?? user?.currency ?? 'PKR';
  const locale = user?.locale ?? 'en-US';
  const bucketNames = new Map(buckets.map((b) => [b.id, b.name]));
  const bucketName = (bill: RecurringExpense) => bucketNames.get(bill.bucketId) ?? 'Removed bucket';
  const sorted = [...bills].sort((a, b) => a.dayOfMonth - b.dayOfMonth);
  // An overdue bill still has to be paid, so it comes before later ones.
  const next = sorted.find((bill) => !getBillDue(bill).paid);
  const shortDate = (date: Date) => formatDate(date, locale, { day: 'numeric', month: 'short' });
  const amount = (bill: RecurringExpense) => (
    <span className="money font-semibold">
      {formatMoney(bill.amountMinor, bill.currency, locale)}
    </span>
  );

  const actions = (bill: RecurringExpense) => (
    <div className="flex items-center justify-end gap-1">
      {!getBillDue(bill).paid && (
        <Button
          variant="outline"
          size="sm"
          className="flex-1 md:flex-none"
          aria-label={`Pay ${bill.name} now`}
          disabled={payMutation.isPending}
          loading={payMutation.isPending && payMutation.variables.id === bill.id}
          onClick={() => payMutation.mutate(bill)}
        >
          Pay now
        </Button>
      )}
      <IconButton
        label={`Edit ${bill.name}`}
        onClick={() => setForm({ open: true, bill })}
        icon={Pencil}
      />
      <IconButton
        variant="ghost-destructive"
        label={`Delete ${bill.name}`}
        onClick={() => setDeleting(bill)}
        icon={Trash2}
      />
    </div>
  );

  const columns: Column<RecurringExpense>[] = [
    {
      header: 'Bill',
      cell: (bill) => (
        <>
          <p className="break-words font-medium">{bill.name}</p>
          <p className="text-muted-foreground">{bucketName(bill)}</p>
        </>
      ),
    },
    {
      header: 'Due this month',
      className: 'whitespace-nowrap',
      cell: (bill) => (
        <>
          <p>{shortDate(getBillDue(bill).date)}</p>
          <DueStatus bill={bill} />
        </>
      ),
    },
    { header: 'Amount', numeric: true, cell: amount },
    { header: 'Actions', hideHeader: true, className: 'w-px pl-6', cell: actions },
  ];

  return (
    <div className="space-y-4 md:space-y-5">
      <PageHeader
        title="Recurring bills"
        description="Bills you pay every month."
        action={
          <Button
            fullWidth="mobile"
            onClick={() => setForm({ open: true, bill: null })}
            icon={Plus}
          >
            New bill
          </Button>
        }
      />

      {bills.length === 0 ? (
        <Panel>
          <EmptyState
            title="No bills yet"
            description="Add rent, internet or anything else you pay every month, then pay each one from its bucket."
          />
        </Panel>
      ) : (
        <>
          <StatStrip
            label="Bill totals"
            stats={[
              {
                label: 'Total each month',
                value: (
                  <Money
                    amountMinor={bills.reduce((sum, b) => sum + b.amountMinor, 0)}
                    currency={currency}
                    locale={locale}
                  />
                ),
              },
              {
                label: 'Next bill',
                value: next ? (
                  <>
                    <span className="block break-words font-semibold leading-tight">
                      {next.name}
                    </span>
                    <span className="text-sm text-muted-foreground">{getBillDue(next).label}</span>
                  </>
                ) : (
                  <span className="font-semibold">All paid this month</span>
                ),
              },
              { label: 'Bills', value: <span className="figure">{bills.length}</span> },
            ]}
          />
          <div className="grid items-start gap-4 md:gap-5 xl:grid-cols-[minmax(0,1fr)_22rem]">
            <Panel title="Your bills">
              <DataTable
                label="Recurring bills"
                columns={columns}
                rows={sorted}
                rowKey={(bill) => bill.id}
                card={(bill) => (
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <p className="break-words font-semibold">{bill.name}</p>
                        <p className="text-sm text-muted-foreground">
                          {bucketName(bill)}, {shortDate(getBillDue(bill).date)}
                        </p>
                      </div>
                      <div className="shrink-0 text-right">
                        {amount(bill)}
                        <div>
                          <DueStatus bill={bill} />
                        </div>
                      </div>
                    </div>
                    {actions(bill)}
                  </div>
                )}
              />
            </Panel>
            <BillCalendar bills={bills} locale={locale} />
          </div>
        </>
      )}

      <BillDialog
        open={form.open}
        bill={form.bill}
        onClose={() => setForm((f) => ({ ...f, open: false }))}
        buckets={buckets}
        currency={currency}
      />
      <ConfirmDialog
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        title={`Delete ${deleting?.name ?? 'bill'}?`}
        description="Payments you’ve already made stay in your expenses."
        confirmLabel="Delete bill"
        destructive
        loadingText="Deleting…"
        onConfirm={async () => deleting && deleteMutation.mutateAsync(deleting.id)}
      />
    </div>
  );
}

function DueStatus({ bill }: { bill: RecurringExpense }) {
  const due = getBillDue(bill);
  if (due.paid) return <StatusBadge tone="good">Paid</StatusBadge>;
  if (due.daysAway <= 0) return <StatusBadge tone="warning">{due.label}</StatusBadge>;
  return <span className="text-sm text-muted-foreground">{due.label}</span>;
}
