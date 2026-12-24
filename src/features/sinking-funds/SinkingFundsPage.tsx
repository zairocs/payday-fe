import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Plus, Search, Trash2 } from 'lucide-react';
import {
  calculateSinkingFundMonthlyNeedMinor,
  formatMoney,
  getMonthKey,
  getMonthsLeft,
  getSinkingFundDueThisMonthMinor,
  getTotalSinkingMonthlyNeedMinor,
  type SinkingFund,
} from '@/domain';
import { apiClient } from '@/lib/api/client';
import { formatMonth } from '@/lib/date';
import { useAuthStore } from '@/store/authStore';
import { Button, IconButton } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { DataTable, type Column } from '@/components/ui/DataTable';
import { TextField } from '@/components/ui/Field';
import { Meter } from '@/components/ui/Meter';
import { Money } from '@/components/ui/Money';
import { PageHeader } from '@/components/ui/PageHeader';
import { PageSkeleton } from '@/components/ui/PageSkeleton';
import { Panel } from '@/components/ui/Panel';
import { StatStrip } from '@/components/ui/StatStrip';
import { EmptyState, ErrorState } from '@/components/ui/States';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { NewFundDialog } from '@/features/sinking-funds/components/NewFundDialog';

export function SinkingFundsPage() {
  const user = useAuthStore((s) => s.user);
  const queryClient = useQueryClient();
  const [createOpen, setCreateOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [deleting, setDeleting] = useState<SinkingFund | null>(null);

  const {
    data: funds,
    isError,
    refetch,
  } = useQuery({
    queryKey: ['sinkingFunds', user?.id],
    queryFn: () => apiClient.listSinkingFunds(user!.id),
    enabled: Boolean(user),
  });
  const { data: buckets = [] } = useQuery({
    queryKey: ['buckets', user?.id],
    queryFn: () => apiClient.getBuckets(user!.id),
    enabled: Boolean(user),
  });

  const refresh = () => queryClient.invalidateQueries({ queryKey: ['sinkingFunds', user?.id] });
  const contributeMutation = useMutation({
    mutationFn: (fund: SinkingFund) =>
      apiClient.addSinkingContribution(user!.id, fund.id, getSinkingFundDueThisMonthMinor(fund)),
    onSuccess: (_data, fund) => {
      refresh();
      toast.success(`This month’s amount added to ${fund.name}`);
    },
    onError: (err: Error) => toast.error(err.message),
  });
  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiClient.deleteSinkingFund(user!.id, id),
    onSuccess: () => {
      refresh();
      toast.success('Sinking fund deleted');
    },
    onError: (err: Error) => toast.error(err.message),
  });

  if (isError) {
    return <ErrorState title="Your sinking funds didn’t load" onRetry={() => refetch()} />;
  }
  if (!funds) return <PageSkeleton label="Loading sinking funds" />;

  const currency = funds[0]?.currency ?? user?.currency ?? 'PKR';
  const locale = user?.locale ?? 'en-US';
  const money = (minor: number) => formatMoney(minor, currency, locale);
  const query = search.trim().toLowerCase();
  const shown = funds
    .filter((fund) => fund.name.toLowerCase().includes(query))
    .sort((a, b) => a.dueMonth.localeCompare(b.dueMonth));
  const isDone = (fund: SinkingFund) => fund.savedMinor >= fund.targetMinor;
  const total = (key: 'savedMinor' | 'targetMinor') => funds.reduce((sum, f) => sum + f[key], 0);

  const due = (fund: SinkingFund) => {
    const months = getMonthsLeft(fund.dueMonth);
    return `${formatMonth(fund.dueMonth, locale)}, ${months} ${months === 1 ? 'month' : 'months'} left`;
  };
  const progress = (fund: SinkingFund) => {
    const percent = (fund.savedMinor / Math.max(1, fund.targetMinor)) * 100;
    return (
      <>
        <Meter percent={percent} label={`${fund.name}: share saved`} />
        <p className="mt-1.5 flex justify-between gap-4 text-sm text-muted-foreground">
          <span className="money">
            {money(fund.savedMinor)} of {money(fund.targetMinor)}
          </span>
          <span className="money">{Math.min(100, Math.floor(percent))}%</span>
        </p>
      </>
    );
  };
  const monthly = (fund: SinkingFund) =>
    isDone(fund) ? (
      <StatusBadge tone="good">Target reached</StatusBadge>
    ) : (
      <span className="money font-semibold">
        {money(calculateSinkingFundMonthlyNeedMinor(fund))}
      </span>
    );
  const actions = (fund: SinkingFund) => (
    <div className="flex items-center justify-end gap-1">
      {!isDone(fund) && getSinkingFundDueThisMonthMinor(fund) === 0 && (
        <span className="mr-2 flex-1 md:flex-none">
          <StatusBadge tone="good">
            Added for {formatMonth(getMonthKey(new Date()), locale)}
          </StatusBadge>
        </span>
      )}
      {getSinkingFundDueThisMonthMinor(fund) > 0 && (
        <Button
          variant="soft"
          size="sm"
          className="mr-1 flex-1 md:flex-none"
          disabled={contributeMutation.isPending}
          loading={contributeMutation.isPending && contributeMutation.variables.id === fund.id}
          onClick={() => contributeMutation.mutate(fund)}
        >
          Add this month’s amount
        </Button>
      )}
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
        <>
          <p className="break-words font-medium">{fund.name}</p>
          <p className="text-muted-foreground">Due {due(fund)}</p>
        </>
      ),
    },
    { header: 'Saved', className: 'w-[32%]', cell: progress },
    { header: 'Each month', numeric: true, cell: monthly },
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
        description="Save a little each month for costs you know are coming."
        action={
          <Button fullWidth="mobile" onClick={() => setCreateOpen(true)} icon={Plus}>
            New sinking fund
          </Button>
        }
      />

      {funds.length === 0 ? (
        <Panel>
          <EmptyState
            title="No sinking funds yet"
            description="Add a cost you know is coming, like car insurance or Eid, and see how much to set aside each month."
          />
        </Panel>
      ) : (
        <>
          <StatStrip
            label="Sinking fund totals"
            stats={[
              {
                label: 'To set aside each month',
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
          <Panel title="Your funds">
            <div className="px-4 pb-4 sm:max-w-sm md:px-5">
              <TextField
                label="Search"
                type="search"
                icon={Search}
                placeholder="Fund name"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            {shown.length === 0 ? (
              <EmptyState
                title="No funds match"
                description="Try another name."
                action={
                  <Button variant="secondary" onClick={() => setSearch('')}>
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
                        <p className="text-sm text-muted-foreground">Due {due(fund)}</p>
                      </div>
                      <div className="shrink-0 text-right">
                        {monthly(fund)}
                        {!isDone(fund) && (
                          <p className="text-sm text-muted-foreground">each month</p>
                        )}
                      </div>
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

      <NewFundDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        buckets={buckets}
        currency={currency}
      />
      <ConfirmDialog
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        title={`Delete ${deleting?.name ?? 'fund'}?`}
        description="Its saved amount will no longer be tracked. This can’t be undone."
        confirmLabel="Delete sinking fund"
        destructive
        onConfirm={() => deleting && deleteMutation.mutate(deleting.id)}
      />
    </div>
  );
}
