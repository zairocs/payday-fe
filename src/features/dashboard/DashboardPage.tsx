import { useState } from 'react';
import { Label } from '@/components/ui/label';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  ArrowRightLeft,
  Clock,
  PiggyBank,
  Repeat,
  SlidersHorizontal,
  type LucideIcon,
} from 'lucide-react';
import {
  BucketHealth,
  WaitItemStatus,
  calculateLoanTotalsMinor,
  calculateSafeToSpendMinor,
  calculateSavedByWaitingMinor,
  formatMoney,
  getFundReadyMonth,
  getBucketHealth,
} from '@/domain';
import { amountOnly } from '@/lib/amount';
import { apiClient } from '@/lib/api/client';
import { refreshBudget } from '@/lib/api/refreshBudget';
import { roundPercent } from '@/lib/split';
import { cn } from '@/lib/utils';
import { formatMonth } from '@/lib/date';
import { useAuthStore } from '@/store/authStore';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Meter } from '@/components/shared/Meter';
import { PlainTable, type Column } from '@/components/shared/DataTable';
import { Money } from '@/components/shared/Money';
import { Skeleton } from '@/components/ui/skeleton';
import {
  ChartSkeleton,
  PanelSkeleton,
  SkeletonPage,
  StatStripSkeleton,
} from '@/components/shared/PageSkeleton';
import { Panel } from '@/components/shared/Panel';
import { StatStrip } from '@/components/shared/StatStrip';
import { EmptyState, ErrorState } from '@/components/shared/States';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { MoveMoneyDialog } from '@/features/dashboard/components/MoveMoneyDialog';
import { PaydaySplit } from '@/features/dashboard/components/PaydaySplit';
import { SalaryDialog } from '@/features/dashboard/components/SalaryDialog';
import { SplitDialog } from '@/features/dashboard/components/SplitDialog';
import { SpendingPanel } from '@/features/dashboard/components/SpendingPanel';
import { getBillDue } from '@/features/recurring/due';
import {
  dailySpending,
  daysSince,
  summariseBuckets,
  type BucketSummary,
} from '@/features/dashboard/summary';

const HEALTH = {
  [BucketHealth.ON_TRACK]: { tone: 'good', label: 'On track' },
  [BucketHealth.NEARLY_USED]: { tone: 'warning', label: 'Nearly used' },
  [BucketHealth.OVER]: { tone: 'critical', label: 'Over budget' },
} as const;

export function DashboardPage() {
  const user = useAuthStore((s) => s.user);
  const [splitOpen, setSplitOpen] = useState(false);
  const [moveOpen, setMoveOpen] = useState(false);
  const [salaryOpen, setSalaryOpen] = useState(false);
  const queryClient = useQueryClient();
  const movedMutation = useMutation({
    mutationFn: ({ bucket, moved }: { bucket: BucketSummary; moved: boolean }) =>
      apiClient.setBucketMoved(bucket.id, moved),
    onSuccess: () => refreshBudget(queryClient, user?.id),
    onError: (err: Error) => toast.error(err.message),
  });

  const { data, isError, refetch } = useQuery({
    queryKey: ['dashboard', user?.id],
    queryFn: () => apiClient.getDashboard(),
    enabled: Boolean(user),
  });
  const { data: recurring = [], isPending: billsLoading } = useQuery({
    queryKey: ['recurring', user?.id],
    queryFn: () => apiClient.listRecurring(),
    enabled: Boolean(user),
  });
  const { data: waitItems = [], isPending: waitLoading } = useQuery({
    queryKey: ['waitQueue', user?.id],
    queryFn: () => apiClient.listWaitItems(),
    enabled: Boolean(user),
  });
  const { data: sinkingFunds = [], isPending: fundsLoading } = useQuery({
    queryKey: ['sinkingFunds', user?.id],
    queryFn: () => apiClient.listSinkingFunds(),
    enabled: Boolean(user),
  });
  const { data: loans = [], isPending: loansLoading } = useQuery({
    queryKey: ['loans', user?.id],
    queryFn: () => apiClient.listLoans(),
    enabled: Boolean(user),
  });

  if (isError) {
    return <ErrorState title="Your dashboard didn’t load" onRetry={() => refetch()} />;
  }
  // Wait for every list, so figures never show as zero first.
  if (!data || billsLoading || waitLoading || fundsLoading || loansLoading) {
    return (
      <SkeletonPage label="Loading dashboard">
        <div className="grid gap-4 md:gap-5 xl:grid-cols-12">
          <Skeleton className="h-52 rounded-xl xl:col-span-5" />
          <PanelSkeleton className="xl:col-span-7">
            <Skeleton className="mx-4 mb-5 h-24 md:mx-5" />
          </PanelSkeleton>
        </div>
        <StatStripSkeleton count={4} />
        <div className="grid gap-4 md:gap-5 xl:grid-cols-12">
          <PanelSkeleton rows={4} className="xl:col-span-8" />
          <PanelSkeleton rows={3} className="xl:col-span-4" />
          <PanelSkeleton className="xl:col-span-8">
            <ChartSkeleton />
          </PanelSkeleton>
          <PanelSkeleton rows={3} className="xl:col-span-4" />
        </div>
      </SkeletonPage>
    );
  }

  const { activeMonth, allocations, expenses } = data;
  const currency = activeMonth?.currency ?? user?.currency ?? 'PKR';
  const locale = user?.locale ?? 'en-US';
  const money = (minor: number) => formatMoney(minor, currency, locale);
  const formatDay = (iso: string) =>
    new Date(iso).toLocaleDateString(locale, { day: 'numeric', month: 'short', timeZone: 'UTC' });

  const summaries = summariseBuckets(allocations, expenses);
  const spend = summaries.filter((b) => !b.locked);
  const locked = summaries.filter((b) => b.locked);
  const spendTotal = spend.reduce((sum, b) => sum + b.allocatedMinor, 0);
  const lockedTotal = locked.reduce((sum, b) => sum + b.allocatedMinor, 0);
  const { owedToYouMinor, youOweMinor } = calculateLoanTotalsMinor(loans);
  const carriedMinor = activeMonth?.carriedOverMinor ?? 0;
  const savingsRate = activeMonth?.incomeMinor
    ? Math.round((lockedTotal / (activeMonth.incomeMinor + carriedMinor)) * 100)
    : 0;

  const upcoming: Array<{
    id: string;
    icon: LucideIcon;
    name: string;
    kind: string;
    when: string;
    amount: string;
  }> = [
    ...recurring
      .map((r) => ({ bill: r, due: getBillDue(r) }))
      .filter(({ due }) => !due.paid)
      .sort((a, b) => a.due.daysAway - b.due.daysAway)
      .map(({ bill, due }) => ({
        id: bill.id,
        icon: Repeat,
        name: bill.name,
        kind: 'Recurring bill',
        when: due.label.toLowerCase(),
        amount: money(bill.amountMinor),
      })),
    ...waitItems
      .filter((w) => w.status === WaitItemStatus.WAITING)
      .map((w) => ({
        id: w.id,
        icon: Clock,
        name: w.name,
        kind: 'Waiting',
        when: `until ${formatDay(w.waitUntil)}`,
        amount: money(w.priceMinor),
      })),
    // Funds that have reached their target need nothing more.
    ...sinkingFunds
      .filter((f) => f.savedMinor < f.targetMinor)
      .map((f) => ({
        id: f.id,
        icon: PiggyBank,
        name: f.name,
        kind: 'Sinking fund',
        when: `${f.dueMonth ? 'due' : 'ready'} ${formatMonth(getFundReadyMonth(f), locale)}`,
        amount: money(f.targetMinor),
      })),
  ].slice(0, 5);

  const safeToSpendMinor = calculateSafeToSpendMinor(allocations, expenses);
  const digits = (minor: number) => amountOnly(minor, currency, locale);
  const bucketColumns: Column<BucketSummary>[] = [
    {
      header: 'Bucket',
      cell: (b) => <span className="font-medium">{b.name}</span>,
    },
    { header: 'Budget', numeric: true, cell: (b) => digits(b.allocatedMinor) },
    { header: 'Spent', numeric: true, cell: (b) => digits(b.spentMinor) },
    {
      header: 'Left',
      numeric: true,
      cell: (b) => (
        <span className={cn('font-semibold', b.remainingMinor < 0 && 'text-destructive')}>
          {digits(b.remainingMinor)}
        </span>
      ),
    },
    {
      header: 'Share left',
      className: 'w-[22%] pl-8',
      cell: (b) => <Meter percent={shareLeft(b)} label={`${b.name}: share left`} />,
    },
    { header: 'Status', className: 'w-36', cell: (b) => <HealthBadge bucket={b} /> },
  ];

  return (
    <div className="relative flex flex-col gap-4 md:gap-5">
      <h1 className="sr-only">Dashboard</h1>
      {activeMonth ? (
        <div className="grid gap-4 md:gap-5 xl:grid-cols-12">
          <section
            aria-label="Safe to spend"
            className="flex min-w-0 flex-col justify-between gap-6 rounded-xl bg-hero p-5 text-white md:p-6 xl:col-span-5"
          >
            <div>
              <h2 className="font-medium text-white/85">Safe to spend</h2>
              <Money
                amountMinor={safeToSpendMinor}
                currency={currency}
                locale={locale}
                className="mt-1 block text-[clamp(2rem,10vw,2.75rem)] md:text-5xl [&>span:first-child]:text-white/85"
              />
              <p className="mt-2 text-white/85">
                Left from <span className="money text-white">{money(spendTotal)}</span>. Day{' '}
                {daysSince(activeMonth.startedAt) + 1} of {activeMonth.label}.
              </p>
            </div>
            <Button
              variant="inverse"
              className="w-full sm:w-auto sm:self-start"
              onClick={() => setSalaryOpen(true)}
            >
              Salary received
            </Button>
          </section>
          <Panel
            title="How this salary is split"
            description={`${money(activeMonth.incomeMinor)} received${carriedMinor > 0 ? `, plus ${money(carriedMinor)} from last month` : ''}`}
            className="xl:col-span-7"
          >
            <div className="px-4 pb-5 pt-2 md:px-5">
              <PaydaySplit spend={spend} locked={locked} currency={currency} locale={locale} />
            </div>
          </Panel>
        </div>
      ) : (
        <Panel>
          <EmptyState
            title="Start with your next salary"
            description="Enter what you were paid and it’s split across your buckets, so you can see what’s safe to spend."
            action={<Button onClick={() => setSalaryOpen(true)}>Salary received</Button>}
          />
        </Panel>
      )}

      <StatStrip
        label="Loans and savings"
        stats={[
          {
            label: 'Owed to you',
            value: (
              <Money
                amountMinor={owedToYouMinor}
                currency={currency}
                locale={locale}
                className={cn(owedToYouMinor > 0 && 'text-success')}
              />
            ),
          },
          {
            label: 'You owe',
            value: (
              <Money
                amountMinor={youOweMinor}
                currency={currency}
                locale={locale}
                className={cn(youOweMinor > 0 && 'text-destructive')}
              />
            ),
          },
          {
            label: 'Saved by waiting',
            value: (
              <Money
                amountMinor={calculateSavedByWaitingMinor(waitItems)}
                currency={currency}
                locale={locale}
              />
            ),
          },
          { label: 'Savings rate', value: <span className="figure">{savingsRate}%</span> },
        ]}
      />

      {activeMonth && (
        <div className="grid gap-4 md:gap-5 xl:grid-cols-12">
          <Panel
            title="Spend buckets"
            description={`Amounts in ${currency}`}
            className="xl:col-span-8"
            action={
              <div className="flex w-full gap-2 sm:w-auto">
                {spend.length > 1 && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="flex-1"
                    icon={ArrowRightLeft}
                    disabled={!spend.some((b) => b.remainingMinor > 0)}
                    onClick={() => setMoveOpen(true)}
                  >
                    Move money
                  </Button>
                )}
                <Button
                  variant="outline"
                  size="sm"
                  className="flex-1"
                  icon={SlidersHorizontal}
                  onClick={() => setSplitOpen(true)}
                >
                  Adjust split
                </Button>
              </div>
            }
          >
            <PlainTable
              label="Spend buckets"
              columns={bucketColumns}
              rows={spend}
              rowKey={(b) => b.id}
              card={(b) => <BucketCard bucket={b} digits={digits} />}
            />
          </Panel>

          <Panel title="Coming up" className="xl:col-span-4">
            {upcoming.length === 0 ? (
              <EmptyState
                title="Nothing coming up"
                description="Recurring bills, sinking funds and items you’re waiting on will show here."
              />
            ) : (
              <ul className="divide-y border-t">
                {upcoming.map((item) => (
                  <li
                    key={item.id}
                    className="flex min-h-14 items-center gap-3 px-4 py-2 text-sm md:px-5"
                  >
                    <item.icon
                      className="h-4 w-4 shrink-0 text-muted-foreground"
                      aria-hidden="true"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="break-words font-medium">{item.name}</p>
                      <p className="text-muted-foreground">
                        {item.kind}, {item.when}
                      </p>
                    </div>
                    <span className="money shrink-0 font-semibold">{item.amount}</span>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <SpendingPanel
            className="xl:col-span-8"
            days={dailySpending(activeMonth, expenses)}
            buckets={spend}
            currency={currency}
            locale={locale}
          />

          <Panel
            title="Move on payday"
            description="Tick each one off once you’ve moved it"
            className="xl:col-span-4"
          >
            <ul className="divide-y border-t">
              {locked.map((bucket) => (
                <li key={bucket.id}>
                  <Label className="relative flex min-h-16 cursor-pointer items-center gap-3 px-4 py-2 text-sm transition-colors hover:bg-surface-raised md:px-5">
                    <Checkbox
                      aria-label={`${bucket.name} moved`}
                      checked={bucket.transferred}
                      disabled={movedMutation.isPending}
                      onCheckedChange={(moved) =>
                        movedMutation.mutate({ bucket, moved: moved === true })
                      }
                    />
                    <div className="min-w-0 flex-1">
                      <p className="break-words font-medium">{bucket.name}</p>
                      <p className="text-muted-foreground">
                        {roundPercent(bucket.percentage)}% of salary
                        {carriedMinor > 0 &&
                          bucket.id === activeMonth.carriedOverTo &&
                          `, plus ${money(carriedMinor)} from last month`}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="money font-semibold">{money(bucket.allocatedMinor)}</p>
                      {bucket.transferred ? (
                        <StatusBadge tone="good">Moved</StatusBadge>
                      ) : (
                        <span className="text-muted-foreground">Not moved yet</span>
                      )}
                    </div>
                  </Label>
                </li>
              ))}
            </ul>
          </Panel>
        </div>
      )}

      {activeMonth && (
        <SplitDialog
          open={splitOpen}
          onClose={() => setSplitOpen(false)}
          month={activeMonth}
          buckets={summaries.map((b, i) => ({ ...b, salaryMinor: allocations[i]!.salaryMinor }))}
        />
      )}
      <MoveMoneyDialog
        open={moveOpen}
        onClose={() => setMoveOpen(false)}
        buckets={spend}
        currency={currency}
      />
      <SalaryDialog
        open={salaryOpen}
        onClose={() => setSalaryOpen(false)}
        currentMonthLabel={activeMonth?.label ?? null}
        leftMinor={safeToSpendMinor}
        buckets={data.buckets}
      />
    </div>
  );
}

function shareLeft(bucket: BucketSummary): number {
  return (bucket.remainingMinor / Math.max(1, bucket.allocatedMinor)) * 100;
}

function HealthBadge({ bucket }: { bucket: BucketSummary }) {
  const health = HEALTH[getBucketHealth(bucket.allocatedMinor, bucket.spentMinor)];
  return <StatusBadge tone={health.tone}>{health.label}</StatusBadge>;
}

function BucketCard({
  bucket,
  digits,
}: {
  bucket: BucketSummary;
  digits: (minor: number) => string;
}) {
  const over = bucket.remainingMinor < 0;
  return (
    <>
      <div className="flex items-baseline justify-between gap-4">
        <p className="min-w-0 break-words font-medium">{bucket.name}</p>
        <p className={cn('money shrink-0 font-semibold', over && 'text-destructive')}>
          {digits(Math.abs(bucket.remainingMinor))}{' '}
          <span className={cn('font-normal', !over && 'text-muted-foreground')}>
            {over ? 'over' : 'left'}
          </span>
        </p>
      </div>
      <Meter className="my-2.5" percent={shareLeft(bucket)} label={`${bucket.name}: share left`} />
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-sm">
        <span className="money text-muted-foreground">
          {digits(bucket.spentMinor)} of {digits(bucket.allocatedMinor)} spent
        </span>
        <HealthBadge bucket={bucket} />
      </div>
    </>
  );
}
