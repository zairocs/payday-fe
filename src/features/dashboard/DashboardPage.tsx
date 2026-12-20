import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import {
  ArrowUpRight,
  Calendar,
  CheckCircle2,
  Clock,
  Lock,
  PiggyBank,
  Repeat,
  Sparkles,
} from 'lucide-react';
import {
  BucketHealth,
  BucketType,
  LoanDirection,
  LoanStatus,
  WaitItemStatus,
  getBucketHealth,
  calculateSafeToSpendMinor,
  formatMoney,
} from '@/domain';
import { apiClient } from '@/lib/api/client';
import { createIdempotencyKey } from '@/lib/api/types';
import { useAuthStore } from '@/store/authStore';

function ProgressRing({
  percent,
  color,
  size = 56,
  stroke = 5,
}: {
  percent: number;
  color: string;
  size?: number;
  stroke?: number;
}) {
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const clamped = Math.min(100, Math.max(0, percent));
  const offset = circ - (clamped / 100) * circ;
  return (
    <svg width={size} height={size} className="-rotate-90 shrink-0" aria-hidden="true">
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke="currentColor"
        strokeWidth={stroke}
        className="text-muted/70"
      />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke={color}
        strokeWidth={stroke}
        strokeDasharray={circ}
        strokeDashoffset={offset}
        strokeLinecap="round"
        className="transition-all duration-500"
      />
    </svg>
  );
}

const HEALTH_STYLE: Record<BucketHealth, { label: string; cls: string }> = {
  [BucketHealth.ON_TRACK]: {
    label: 'On track',
    cls: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/20',
  },
  [BucketHealth.NEARLY_USED]: {
    label: 'Nearly used',
    cls: 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/20',
  },
  [BucketHealth.OVER]: {
    label: 'Over',
    cls: 'bg-red-500/10 text-red-700 dark:text-red-300 border-red-500/20',
  },
};

export function DashboardPage() {
  const user = useAuthStore((s) => s.user);
  const queryClient = useQueryClient();
  const [salaryOpen, setSalaryOpen] = useState(false);
  const [salaryAmount, setSalaryAmount] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['dashboard', user?.id],
    queryFn: () => apiClient.getDashboard(user!.id),
    enabled: Boolean(user),
  });
  const { data: recurring = [] } = useQuery({
    queryKey: ['recurring', user?.id],
    queryFn: () => apiClient.listRecurring(user!.id),
    enabled: Boolean(user),
  });
  const { data: waitItems = [] } = useQuery({
    queryKey: ['waitQueue', user?.id],
    queryFn: () => apiClient.listWaitItems(user!.id),
    enabled: Boolean(user),
  });
  const { data: sinkingFunds = [] } = useQuery({
    queryKey: ['sinkingFunds', user?.id],
    queryFn: () => apiClient.listSinkingFunds(user!.id),
    enabled: Boolean(user),
  });
  const { data: loans = [] } = useQuery({
    queryKey: ['loans', user?.id],
    queryFn: () => apiClient.listLoans(user!.id),
    enabled: Boolean(user),
  });

  const salaryMutation = useMutation({
    mutationFn: () =>
      apiClient.startSalaryMonth(
        user!.id,
        { incomeMinor: Math.round(Number(salaryAmount) * 100) },
        createIdempotencyKey(),
      ),
    onSuccess: () => {
      setSalaryAmount('');
      setSalaryOpen(false);
      queryClient.invalidateQueries({ queryKey: ['dashboard', user?.id] });
      toast.success('New budget month started!');
    },
    onError: (err: Error) => toast.error(err.message),
  });

  if (isLoading || !data) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-12 gap-5 animate-pulse">
        <div className="md:col-span-7 h-52 rounded-[18px] bg-muted/70" />
        <div className="md:col-span-5 h-52 rounded-[18px] bg-muted/70" />
        <div className="md:col-span-12 h-36 rounded-[18px] bg-muted/70" />
      </div>
    );
  }

  const { activeMonth, buckets, allocations, expenses } = data;
  const currency = activeMonth?.currency ?? user?.currency ?? 'PKR';
  const locale = user?.locale ?? 'en-US';

  const safeToSpend = calculateSafeToSpendMinor(allocations, expenses);
  const spendAllocations = allocations.filter((a) => a.bucketType === BucketType.SPEND);
  const lockedAllocations = allocations.filter((a) => a.bucketType === BucketType.LOCKED);
  const totalSpendAllocated = spendAllocations.reduce((s, a) => s + a.allocatedMinor, 0);
  const totalSpendRemainingPct =
    totalSpendAllocated > 0 ? Math.round((Math.max(0, safeToSpend) / totalSpendAllocated) * 100) : 0;

  const daysSinceSalary = activeMonth
    ? Math.max(0, Math.floor((Date.now() - new Date(activeMonth.startedAt).getTime()) / 86_400_000))
    : 0;

  const owedToYou = loans
    .filter((l) => l.direction === LoanDirection.LENT && l.status === LoanStatus.OPEN)
    .reduce((sum, l) => sum + (l.principalMinor - l.repaidMinor), 0);
  const youOwe = loans
    .filter((l) => l.direction === LoanDirection.BORROWED && l.status === LoanStatus.OPEN)
    .reduce((sum, l) => sum + (l.principalMinor - l.repaidMinor), 0);
  const savedByWaiting = waitItems
    .filter((w) => w.status === WaitItemStatus.DROPPED)
    .reduce((sum, w) => sum + w.priceMinor, 0);
  const savingsRate =
    activeMonth && activeMonth.incomeMinor > 0
      ? Math.round(
          (lockedAllocations.reduce((s, a) => s + a.allocatedMinor, 0) / activeMonth.incomeMinor) *
            100,
        )
      : 0;

  const dailyMap = new Map<string, number>();
  for (const e of expenses) {
    if (e.amountMinor > 0) {
      const day = e.occurredAt.slice(5, 10);
      dailyMap.set(day, (dailyMap.get(day) ?? 0) + e.amountMinor / 100);
    }
  }
  const trendData = Array.from(dailyMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, amount]) => ({ date, amount: Number(amount.toFixed(2)) }));

  const mixData = spendAllocations
    .map((a) => {
      const spent = expenses
        .filter((e) => e.bucketId === a.bucketId)
        .reduce((sum, e) => sum + e.amountMinor, 0);
      const bucket = buckets.find((b) => b.id === a.bucketId);
      return {
        name: a.bucketName,
        value: Math.max(0, spent) / 100,
        color: bucket?.color ?? '#0d9488',
      };
    })
    .filter((d) => d.value > 0);

  return (
    <div className="space-y-6">
      {/* Top Bento Row: Hero + Trend */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Hero Safe to Spend Card */}
        <section className="lg:col-span-7 fintech-card p-6 md:p-8 flex flex-col justify-between gap-6 relative overflow-hidden">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-primary-soft text-primary px-3 py-1 text-xs font-semibold">
                <Calendar className="h-3.5 w-3.5" />
                {activeMonth ? `${activeMonth.label} · Day ${daysSinceSalary + 1}` : 'No active month'}
              </div>
              <p className="text-sm font-medium text-muted-foreground pt-1">Safe to spend</p>
              <div className="text-5xl md:text-6xl font-extrabold money tracking-tight">
                {formatMoney(safeToSpend, currency, locale)}
              </div>
              <p className="text-xs text-muted-foreground">
                Remaining across {spendAllocations.length} spend buckets
              </p>
            </div>
            <div className="hidden sm:flex flex-col items-center gap-1">
              <div className="relative flex items-center justify-center">
                <ProgressRing percent={totalSpendRemainingPct} color="hsl(var(--primary))" size={92} stroke={8} />
                <span className="absolute text-sm font-bold money">{totalSpendRemainingPct}%</span>
              </div>
              <span className="text-[11px] text-muted-foreground">left</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {salaryOpen ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (Number(salaryAmount) > 0) salaryMutation.mutate();
                }}
                className="flex flex-wrap items-center gap-2 w-full sm:w-auto"
              >
                <input
                  autoFocus
                  type="number"
                  min="1"
                  step="0.01"
                  required
                  value={salaryAmount}
                  onChange={(e) => setSalaryAmount(e.target.value)}
                  placeholder={`Amount (${currency})`}
                  className="rounded-xl border bg-background px-3.5 py-2 text-sm money w-44"
                />
                <button
                  type="submit"
                  className="rounded-xl bg-primary text-primary-foreground px-4 py-2 text-sm font-semibold"
                >
                  Start month
                </button>
                <button
                  type="button"
                  onClick={() => setSalaryOpen(false)}
                  className="rounded-xl border px-3 py-2 text-sm"
                >
                  Cancel
                </button>
              </form>
            ) : (
              <button
                type="button"
                onClick={() => setSalaryOpen(true)}
                className="inline-flex items-center gap-2 rounded-xl bg-primary text-primary-foreground px-5 py-2.5 text-sm font-semibold hover:opacity-95 transition-opacity shadow-sm"
              >
                <Sparkles className="h-4 w-4" />
                Salary received
              </button>
            )}
            <Link
              to="/expenses"
              className="inline-flex items-center gap-1 rounded-xl border px-4 py-2.5 text-sm font-medium hover:bg-muted transition-colors"
            >
              View expenses
              <ArrowUpRight className="h-4 w-4" />
            </Link>
          </div>
        </section>

        {/* Spending Trend Card */}
        <section className="lg:col-span-5 fintech-card p-6 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-semibold text-base">Spending trend</h2>
              <p className="text-xs text-muted-foreground">Current budget month</p>
            </div>
            <Link to="/reports" className="text-xs font-medium text-primary hover:underline">
              Full report
            </Link>
          </div>
          <div className="h-44">
            {trendData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-sm text-muted-foreground">
                Log an expense to see your trend.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={trendData}>
                  <defs>
                    <linearGradient id="spendFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis hide />
                  <Tooltip />
                  <Area
                    type="monotone"
                    dataKey="amount"
                    stroke="hsl(var(--primary))"
                    strokeWidth={2.5}
                    fill="url(#spendFill)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>
      </div>

      {/* Quick Stats Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Owed to you', value: formatMoney(owedToYou, currency, locale), tone: 'text-emerald-600 dark:text-emerald-400' },
          { label: 'You owe', value: formatMoney(youOwe, currency, locale), tone: 'text-amber-600 dark:text-amber-400' },
          { label: 'Saved by waiting', value: formatMoney(savedByWaiting, currency, locale), tone: 'text-primary' },
          { label: 'Savings rate', value: `${savingsRate}%`, tone: 'text-foreground' },
        ].map((stat) => (
          <div key={stat.label} className="fintech-card px-5 py-4">
            <div className="text-xs font-medium text-muted-foreground">{stat.label}</div>
            <div className={`text-2xl font-bold money mt-1 ${stat.tone}`}>{stat.value}</div>
          </div>
        ))}
      </div>

      {/* Spend Buckets Grid */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold tracking-tight">Spend buckets</h2>
          <Link to="/settings" className="text-xs font-medium text-primary hover:underline">
            Manage split
          </Link>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {spendAllocations.map((alloc) => {
            const bucket = buckets.find((b) => b.id === alloc.bucketId);
            const spent = expenses
              .filter((e) => e.bucketId === alloc.bucketId)
              .reduce((sum, e) => sum + e.amountMinor, 0);
            const remaining = alloc.allocatedMinor - spent;
            const pct = alloc.allocatedMinor > 0 ? Math.round((spent / alloc.allocatedMinor) * 100) : 0;
            const health = getBucketHealth(alloc.allocatedMinor, spent);
            const badge = HEALTH_STYLE[health];
            const color = bucket?.color ?? '#0d9488';

            return (
              <div key={alloc.id} className="fintech-card-hover p-5 space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="h-3 w-3 rounded-full shrink-0"
                      style={{ backgroundColor: color }}
                    />
                    <span className="font-semibold text-sm truncate">{alloc.bucketName}</span>
                  </div>
                  <span className={`text-[11px] font-medium px-2 py-0.5 rounded-full border shrink-0 ${badge.cls}`}>
                    {badge.label}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="text-xl font-bold money">
                      {formatMoney(remaining, currency, locale)}
                    </div>
                    <div className="text-xs text-muted-foreground money">
                      {formatMoney(spent, currency, locale)} of {formatMoney(alloc.allocatedMinor, currency, locale)}
                    </div>
                  </div>
                  <ProgressRing percent={pct} color={color} size={50} stroke={5} />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Bottom Bento Row: Move on Payday + Spending Mix + Coming Up */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Locked Buckets */}
        <section className="lg:col-span-4 fintech-card p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Lock className="h-4 w-4 text-muted-foreground" />
            <h2 className="font-semibold text-base">Move on payday</h2>
          </div>
          <div className="space-y-3">
            {lockedAllocations.map((alloc) => (
              <div
                key={alloc.id}
                className="flex items-center justify-between rounded-xl border border-border/60 bg-surface-raised px-3.5 py-3"
              >
                <div className="flex items-center gap-2.5">
                  <CheckCircle2
                    className={`h-4 w-4 ${alloc.transferred ? 'text-emerald-500' : 'text-muted-foreground/50'}`}
                  />
                  <div>
                    <div className="text-sm font-medium">{alloc.bucketName}</div>
                    <div className="text-xs text-muted-foreground">{alloc.percentage}% locked</div>
                  </div>
                </div>
                <span className="text-sm font-bold money">
                  {formatMoney(alloc.allocatedMinor, currency, locale)}
                </span>
              </div>
            ))}
          </div>
        </section>

        {/* Spending Mix Donut */}
        <section className="lg:col-span-4 fintech-card p-6 space-y-3">
          <h2 className="font-semibold text-base">Spending mix</h2>
          <div className="h-48">
            {mixData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-sm text-muted-foreground">
                No spend logged yet.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={mixData} dataKey="value" nameKey="name" innerRadius={48} outerRadius={76} paddingAngle={3}>
                    {mixData.map((d, i) => (
                      <Cell key={i} fill={d.color} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>

        {/* Coming Up */}
        <section className="lg:col-span-4 fintech-card p-6 space-y-4">
          <h2 className="font-semibold text-base">Coming up</h2>
          <div className="space-y-3 text-sm">
            {recurring.slice(0, 2).map((r) => (
              <div key={r.id} className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 truncate text-muted-foreground">
                  <Repeat className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{r.name}</span>
                </span>
                <span className="font-semibold money shrink-0">
                  Day {r.dayOfMonth}
                </span>
              </div>
            ))}
            {sinkingFunds.slice(0, 2).map((f) => (
              <div key={f.id} className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 truncate text-muted-foreground">
                  <PiggyBank className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{f.name}</span>
                </span>
                <span className="text-xs font-medium shrink-0">{f.dueMonth}</span>
              </div>
            ))}
            {waitItems.filter((w) => w.status === WaitItemStatus.WAITING).slice(0, 1).map((w) => (
              <div key={w.id} className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 truncate text-muted-foreground">
                  <Clock className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{w.name}</span>
                </span>
                <span className="text-xs font-medium shrink-0">Wait</span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
