import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import {
  getFundContributionMinor,
  formatMoney,
  getFundReadyMonth,
  getMonthsUntil,
  getSinkingFundDueNowMinor,
  getTotalSinkingMonthlyNeedMinor,
  type SinkingFund,
} from '@/domain';
import { apiClient } from '@/lib/api/client';
import { refreshBudget } from '@/lib/api/refreshBudget';
import { useIdempotencyKey } from '@/lib/api/useIdempotencyKey';
import { reload } from '@/lib/api/reload';
import { formatMonth, formatMonths } from '@/lib/date';
import { useAuthStore } from '@/store/authStore';
import { Button } from '@/components/ui/button';
import { IconButton } from '@/components/shared/IconButton';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { DataTable, type Column } from '@/components/shared/DataTable';
import { Meter } from '@/components/shared/Meter';
import { Money } from '@/components/shared/Money';
import { PageHeader } from '@/components/shared/PageHeader';
import { PageSkeleton } from '@/components/shared/PageSkeleton';
import { Panel } from '@/components/shared/Panel';
import { SearchInput } from '@/components/shared/SearchInput';
import { StatStrip } from '@/components/shared/StatStrip';
import { EmptyState, ErrorState } from '@/components/shared/States';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { FundDialog } from '@/features/sinking-funds/components/FundDialog';

export function SinkingFundsPage() {
  const user = useAuthStore((s) => s.user);
  const queryClient = useQueryClient();
  const [form, setForm] = useState<{ open: boolean; fund: SinkingFund | null }>({
    open: false,
    fund: null,
  });
  const [search, setSearch] = useState('');
  const [deleting, setDeleting] = useState<SinkingFund | null>(null);

  const {
    data: funds,
    isError,
    refetch,
  } = useQuery({
    queryKey: ['sinkingFunds', user?.id],
    queryFn: () => apiClient.listSinkingFunds(),
    enabled: Boolean(user),
  });
  const { data: buckets = [], isPending: bucketsLoading } = useQuery({
    queryKey: ['buckets', user?.id],
    queryFn: () => apiClient.getBuckets(),
    enabled: Boolean(user),
  });

  const keyFor = useIdempotencyKey();
  const contributeMutation = useMutation({
    mutationFn: (fund: SinkingFund) =>
      apiClient.addSinkingContribution(
        fund.id,
        getSinkingFundDueNowMinor(fund),
        keyFor([fund.id, fund.version]),
      ),
    onSuccess: (_data, fund) => {
      refreshBudget(queryClient, user?.id, 'sinkingFunds');
      toast.success(`${money(getSinkingFundDueNowMinor(fund))} added to ${fund.name}`);
    },
    onError: (err: Error) => toast.error(err.message),
  });
  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiClient.deleteSinkingFund(id),
    onSuccess: () => {
      reload(queryClient, ['sinkingFunds', user?.id]);
      toast.success('Sinking fund deleted');
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const currency = funds?.[0]?.currency ?? user?.currency ?? 'PKR';
  const locale = user?.locale ?? 'en-US';
  const money = (minor: number) => formatMoney(minor, currency, locale);

  if (isError) {
    return <ErrorState title="Your sinking funds didn’t load" onRetry={() => refetch()} />;
  }
  if (!funds || bucketsLoading)
    return <PageSkeleton label="Loading sinking funds" stats={3} toolbar rows={4} />;

  const query = search.trim().toLowerCase();
  const shown = funds
    .filter((fund) => fund.name.toLowerCase().includes(query))
    .sort((a, b) => getFundReadyMonth(a).localeCompare(getFundReadyMonth(b)));
  const isDone = (fund: SinkingFund) => fund.savedMinor >= fund.targetMinor;
  const total = (key: 'savedMinor' | 'targetMinor') => funds.reduce((sum, f) => sum + f[key], 0);

  const due = (fund: SinkingFund) => {
    const ready = getFundReadyMonth(fund);
    const month = formatMonth(ready, locale);
    const months = getMonthsUntil(ready);
    if (!fund.dueMonth) {
      if (isDone(fund)) return 'You can buy it now';
      if (months === 0) return 'You can buy it this month';
      return `You can buy it in ${month}, ${formatMonths(months)} left`;
    }
    if (months < 0) return `Was due ${month}`;
    if (months === 0) return `Due this month, ${month}`;
    return `Due ${month}, ${formatMonths(months)} left`;
  };
  const progress = (fund: SinkingFund) => {
    const percent = (fund.savedMinor / Math.max(1, fund.targetMinor)) * 100;
    return (
      <>
        <Meter percent={percent} label={`${fund.name}: share saved`} />
        <p className="mt-1.5 flex justify-between gap-3 text-sm text-muted-foreground">
          <span className="money">
            {money(fund.savedMinor)} of {money(fund.targetMinor)}
          </span>
          <span className="money">{Math.min(100, Math.floor(percent))}%</span>
        </p>
      </>
    );
  };
  const contribution = (fund: SinkingFund) =>
    isDone(fund) ? (
      <StatusBadge tone="good">Target reached</StatusBadge>
    ) : (
      <>
        <p className="money font-semibold">{money(getFundContributionMinor(fund))}</p>
        <p className="text-sm text-muted-foreground">
          {fund.everyMonths === 12 ? 'every year' : 'every month'}
        </p>
      </>
    );
  const actions = (fund: SinkingFund) => (
    <div className="flex items-center justify-end gap-2">
      {!isDone(fund) && getSinkingFundDueNowMinor(fund) === 0 && (
        <span className="flex-1 md:flex-none">
          <StatusBadge tone="good">Added</StatusBadge>
        </span>
      )}
      {getSinkingFundDueNowMinor(fund) > 0 && (
        <Button
          variant="outline"
          size="sm"
          className="flex-1 md:flex-none"
          aria-label={`Add ${money(getSinkingFundDueNowMinor(fund))} to ${fund.name}`}
          disabled={contributeMutation.isPending}
          loading={contributeMutation.isPending && contributeMutation.variables.id === fund.id}
          onClick={() => contributeMutation.mutate(fund)}
        >
          Add now
        </Button>
      )}
      <IconButton
        label={`Edit ${fund.name}`}
        onClick={() => setForm({ open: true, fund })}
        icon={Pencil}
      />
      <IconButton
        variant="ghost-destructive"
        label={`Delete ${fund.name}`}
        onClick={() => setDeleting(fund)}
        icon={Trash2}
      />
    </div>
  );

  const columns: Column<SinkingFund>[] = [
    {
      header: 'Fund',
      cell: (fund) => (
        <div className="min-w-44">
          <p className="break-words font-medium">{fund.name}</p>
          <p className="text-muted-foreground">{due(fund)}</p>
        </div>
      ),
    },
    { header: 'Saved', className: 'w-[34%]', cell: progress },
    { header: 'To add', numeric: true, cell: contribution },
    {
      header: 'Actions',
      hideHeader: true,
      className: 'w-px whitespace-nowrap pl-4',
      cell: actions,
    },
  ];

  return (
    <div className="space-y-4 md:space-y-5">
      <PageHeader
        title="Sinking funds"
        description="Save a little at a time for things you want to buy and costs you know are coming."
        action={
          <Button
            fullWidth="mobile"
            onClick={() => setForm({ open: true, fund: null })}
            icon={Plus}
          >
            New sinking fund
          </Button>
        }
      />

      {funds.length === 0 ? (
        <Panel>
          <EmptyState
            title="No sinking funds yet"
            description="Add something you’re saving for, like a laptop or car insurance. Choose a date to see how much to add, or an amount to see when you can buy it."
          />
        </Panel>
      ) : (
        <>
          <StatStrip
            label="Sinking fund totals"
            stats={[
              {
                label: funds.some((f) => f.everyMonths === 12)
                  ? 'Average to set aside each month'
                  : 'To set aside each month',
                value: (
                  <Money
                    amountMinor={getTotalSinkingMonthlyNeedMinor(funds)}
                    currency={currency}
                    locale={locale}
                  />
                ),
              },
              {
                label: 'Saved so far',
                value: (
                  <Money amountMinor={total('savedMinor')} currency={currency} locale={locale} />
                ),
              },
              {
                label: 'Total of all targets',
                value: (
                  <Money amountMinor={total('targetMinor')} currency={currency} locale={locale} />
                ),
              },
            ]}
          />
          <Panel
            title="Your funds"
            action={
              <SearchInput
                label="Search funds"
                placeholder="Search by name"
                value={search}
                onChange={setSearch}
              />
            }
          >
            {shown.length === 0 ? (
              <EmptyState
                title="No funds match"
                description="Try another name."
                action={
                  <Button variant="outline" onClick={() => setSearch('')}>
                    Show all funds
                  </Button>
                }
              />
            ) : (
              <DataTable
                key={query}
                label="Sinking funds"
                columns={columns}
                rows={shown}
                rowKey={(fund) => fund.id}
                card={(fund) => (
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <p className="break-words font-semibold">{fund.name}</p>
                        <p className="text-sm text-muted-foreground">{due(fund)}</p>
                      </div>
                      <div className="shrink-0 text-right">{contribution(fund)}</div>
                    </div>
                    <div>{progress(fund)}</div>
                    {actions(fund)}
                  </div>
                )}
              />
            )}
          </Panel>
        </>
      )}

      <FundDialog
        open={form.open}
        onClose={() => setForm((f) => ({ ...f, open: false }))}
        fund={form.fund}
        buckets={buckets}
        currency={currency}
      />
      <ConfirmDialog
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        title={`Delete ${deleting?.name ?? 'fund'}?`}
        description="Its saved amount will no longer be tracked. Amounts you’ve added stay in your expenses. This can’t be undone."
        confirmLabel="Delete sinking fund"
        destructive
        loadingText="Deleting…"
        onConfirm={async () => deleting && deleteMutation.mutateAsync(deleting.id)}
      />
    </div>
  );
}
