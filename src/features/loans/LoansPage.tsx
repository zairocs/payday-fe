import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  ArrowDownLeft,
  ArrowUpRight,
  HandCoins,
  Plus,
  Search,
  Scale,
  CheckCircle2,
  X,
} from 'lucide-react';
import { Loan, LoanDirection, LoanStatus, formatMoney } from '@/domain';
import { apiClient } from '@/lib/api/client';
import { createIdempotencyKey } from '@/lib/api/types';
import { useAuthStore } from '@/store/authStore';

type FilterTab = 'ALL' | 'LENT' | 'BORROWED' | 'SETTLED';

function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');
}

export function LoansPage() {
  const user = useAuthStore((s) => s.user);
  const queryClient = useQueryClient();

  const [tab, setTab] = useState<FilterTab>('ALL');
  const [search, setSearch] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [repayLoan, setRepayLoan] = useState<Loan | null>(null);
  const [repayAmount, setRepayAmount] = useState('');

  const [direction, setDirection] = useState<LoanDirection>(LoanDirection.LENT);
  const [person, setPerson] = useState('');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [bucketId, setBucketId] = useState('');

  const { data: loans = [] } = useQuery({
    queryKey: ['loans', user?.id],
    queryFn: () => apiClient.listLoans(user!.id),
    enabled: Boolean(user),
  });
  const { data: buckets = [] } = useQuery({
    queryKey: ['buckets', user?.id],
    queryFn: () => apiClient.getBuckets(user!.id),
    enabled: Boolean(user),
  });

  // Always derive currency consistently from active records / user settings.
  const currency = loans[0]?.currency ?? user?.currency ?? 'PKR';
  const locale = user?.locale ?? 'en-US';

  const owedToYou = loans
    .filter((l) => l.direction === LoanDirection.LENT && l.status === LoanStatus.OPEN)
    .reduce((sum, l) => sum + (l.principalMinor - l.repaidMinor), 0);
  const youOwe = loans
    .filter((l) => l.direction === LoanDirection.BORROWED && l.status === LoanStatus.OPEN)
    .reduce((sum, l) => sum + (l.principalMinor - l.repaidMinor), 0);
  const openCount = loans.filter((l) => l.status === LoanStatus.OPEN).length;
  const netPosition = owedToYou - youOwe;

  const filtered = loans.filter((l) => {
    if (tab === 'LENT' && l.direction !== LoanDirection.LENT) return false;
    if (tab === 'BORROWED' && l.direction !== LoanDirection.BORROWED) return false;
    if (tab === 'SETTLED' && l.status !== LoanStatus.SETTLED) return false;
    const q = search.trim().toLowerCase();
    if (q && !l.person.toLowerCase().includes(q) && !l.note.toLowerCase().includes(q)) return false;
    return true;
  });

  const createMutation = useMutation({
    mutationFn: () =>
      apiClient.createLoan(user!.id, {
        direction,
        person,
        principalMinor: Math.round(Number(amount) * 100),
        bucketId: bucketId || buckets[0]?.id || '',
        note,
      }),
    onSuccess: () => {
      setPerson('');
      setAmount('');
      setNote('');
      setCreateOpen(false);
      queryClient.invalidateQueries({ queryKey: ['loans', user?.id] });
      queryClient.invalidateQueries({ queryKey: ['dashboard', user?.id] });
      toast.success('Loan recorded');
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const repayMutation = useMutation({
    mutationFn: () =>
      apiClient.repayLoan(
        user!.id,
        repayLoan!.id,
        Math.round(Number(repayAmount) * 100),
        createIdempotencyKey(),
      ),
    onSuccess: () => {
      setRepayLoan(null);
      setRepayAmount('');
      queryClient.invalidateQueries({ queryKey: ['loans', user?.id] });
      queryClient.invalidateQueries({ queryKey: ['dashboard', user?.id] });
      toast.success('Repayment recorded');
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const tabs: Array<{ id: FilterTab; label: string }> = [
    { id: 'ALL', label: `All (${loans.length})` },
    { id: 'LENT', label: 'I lent' },
    { id: 'BORROWED', label: 'I borrowed' },
    { id: 'SETTLED', label: 'Settled' },
  ];

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Loans</h1>
          <p className="text-sm text-muted-foreground">
            Track money lent and borrowed with partial repayments.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="inline-flex items-center gap-2 rounded-xl bg-primary text-primary-foreground px-4 py-2.5 text-sm font-semibold hover:opacity-95 transition-opacity shadow-sm"
        >
          <Plus className="h-4 w-4" />
          New loan
        </button>
      </div>

      {/* Summary Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="fintech-card p-5 space-y-1">
          <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
            <ArrowDownLeft className="h-4 w-4 text-emerald-500" />
            Owed to you
          </div>
          <div className="text-2xl font-bold money text-emerald-600 dark:text-emerald-400">
            {formatMoney(owedToYou, currency, locale)}
          </div>
        </div>
        <div className="fintech-card p-5 space-y-1">
          <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
            <ArrowUpRight className="h-4 w-4 text-amber-500" />
            You owe
          </div>
          <div className="text-2xl font-bold money text-amber-600 dark:text-amber-400">
            {formatMoney(youOwe, currency, locale)}
          </div>
        </div>
        <div className="fintech-card p-5 space-y-1">
          <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
            <Scale className="h-4 w-4 text-primary" />
            Net position
          </div>
          <div className="text-2xl font-bold money">
            {formatMoney(netPosition, currency, locale)}
          </div>
        </div>
        <div className="fintech-card p-5 space-y-1">
          <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
            <HandCoins className="h-4 w-4 text-muted-foreground" />
            Open loans
          </div>
          <div className="text-2xl font-bold money">{openCount}</div>
        </div>
      </div>

      {/* Main Two-Column Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-8 space-y-4">
          {/* Filter Tabs + Search */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex rounded-xl bg-muted/70 p-1 gap-0.5" role="tablist">
              {tabs.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={tab === t.id}
                  onClick={() => setTab(t.id)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                    tab === t.id
                      ? 'bg-surface text-foreground shadow-sm'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
            <div className="relative flex-1 min-w-[200px] max-w-xs">
              <Search className="h-4 w-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search person or note..."
                className="w-full rounded-xl border bg-surface pl-9 pr-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring"
              />
            </div>
          </div>

          {/* Loans List */}
          {filtered.length === 0 ? (
            <div className="fintech-card p-10 text-center space-y-3">
              <div className="mx-auto h-12 w-12 rounded-2xl bg-primary-soft text-primary flex items-center justify-center">
                <HandCoins className="h-6 w-6" />
              </div>
              <div className="font-semibold">No loans match this view</div>
              <p className="text-sm text-muted-foreground max-w-sm mx-auto">
                Record money you lent or borrowed to keep your buckets accurate.
              </p>
              <button
                type="button"
                onClick={() => setCreateOpen(true)}
                className="inline-flex items-center gap-2 rounded-xl bg-primary text-primary-foreground px-4 py-2 text-sm font-semibold"
              >
                <Plus className="h-4 w-4" /> New loan
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {filtered.map((l) => {
                const remaining = Math.max(0, l.principalMinor - l.repaidMinor);
                const pct = Math.min(
                  100,
                  Math.round((l.repaidMinor / Math.max(1, l.principalMinor)) * 100),
                );
                const isLent = l.direction === LoanDirection.LENT;
                const isSettled = l.status === LoanStatus.SETTLED;

                return (
                  <div key={l.id} className="fintech-card-hover p-5 space-y-4">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div className="h-11 w-11 rounded-full bg-primary-soft text-primary font-bold text-sm flex items-center justify-center shrink-0">
                          {initials(l.person) || '?'}
                        </div>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold truncate">{l.person}</span>
                            <span
                              className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${
                                isLent
                                  ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/20'
                                  : 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/20'
                              }`}
                            >
                              {isLent ? 'I lent' : 'I borrowed'}
                            </span>
                            <span className="text-[11px] font-medium px-2 py-0.5 rounded-full border border-border text-muted-foreground">
                              {l.status}
                            </span>
                          </div>
                          <div className="text-xs text-muted-foreground mt-0.5">
                            {l.note || 'No note'} · {l.createdAt.slice(0, 10)}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        <div className="text-right">
                          <div className="text-lg font-bold money">
                            {formatMoney(remaining, l.currency, locale)}
                          </div>
                          <div className="text-xs text-muted-foreground money">
                            of {formatMoney(l.principalMinor, l.currency, locale)}
                          </div>
                        </div>
                        {!isSettled && remaining > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              setRepayLoan(l);
                              setRepayAmount((remaining / 100).toFixed(2));
                            }}
                            className="rounded-xl bg-primary text-primary-foreground px-3.5 py-2 text-xs font-semibold hover:opacity-95 whitespace-nowrap"
                          >
                            Record repayment
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${
                            isSettled ? 'bg-emerald-500' : 'bg-primary'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <div className="flex justify-between text-xs text-muted-foreground money">
                        <span>{pct}% repaid</span>
                        <span>
                          {isSettled
                            ? 'Settled'
                            : `${formatMoney(l.repaidMinor, l.currency, locale)} paid so far`}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Summary Panel */}
        <aside className="lg:col-span-4 fintech-card p-6 space-y-5">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-primary" />
            <h2 className="font-semibold text-base">How loans affect buckets</h2>
          </div>
          <ul className="space-y-3 text-sm text-muted-foreground">
            <li>
              <strong className="text-foreground">I lent:</strong> Deducted from your chosen bucket
              immediately. Each repayment credits it back.
            </li>
            <li>
              <strong className="text-foreground">I borrowed:</strong> Not counted as income.
              Repayments deduct from your chosen bucket.
            </li>
            <li>
              <strong className="text-foreground">Partial payments:</strong> Use{' '}
              <em>Record repayment</em> to log any amount up to the remaining balance.
            </li>
          </ul>
        </aside>
      </div>

      {/* New Loan Dialog */}
      {createOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-black/45 backdrop-blur-sm md:p-4"
          onClick={() => setCreateOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="New loan"
        >
          <div
            className="w-full md:max-w-md rounded-t-3xl md:rounded-2xl border bg-popover p-6 shadow-2xl space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold">New loan</h2>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="rounded-full p-2 hover:bg-muted text-muted-foreground"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!person.trim() || Number(amount) <= 0) return;
                createMutation.mutate();
              }}
              className="space-y-4"
            >
              {/* Segmented control for Direction */}
              <div className="grid grid-cols-2 rounded-xl bg-muted p-1 gap-1">
                {[
                  { value: LoanDirection.LENT, label: 'I lent' },
                  { value: LoanDirection.BORROWED, label: 'I borrowed' },
                ].map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setDirection(opt.value)}
                    className={`rounded-lg py-2 text-sm font-semibold transition-colors ${
                      direction === opt.value
                        ? 'bg-surface text-foreground shadow-sm'
                        : 'text-muted-foreground'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground">Person</label>
                <input
                  required
                  value={person}
                  onChange={(e) => setPerson(e.target.value)}
                  placeholder="Jordan"
                  className="w-full rounded-xl border bg-background px-3.5 py-2.5 text-sm"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground">
                  Amount ({currency})
                </label>
                <input
                  required
                  type="number"
                  inputMode="decimal"
                  min="0.01"
                  step="0.01"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="0.00"
                  className="w-full rounded-xl border bg-background px-3.5 py-2.5 text-sm money"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground">Bucket</label>
                <div className="flex flex-wrap gap-2">
                  {buckets.map((b) => {
                    const selected = (bucketId || buckets[0]?.id) === b.id;
                    return (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => setBucketId(b.id)}
                        className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium border ${
                          selected
                            ? 'bg-primary text-primary-foreground border-primary'
                            : 'bg-background hover:bg-accent'
                        }`}
                      >
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: selected ? 'currentColor' : b.color }}
                        />
                        {b.name}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground">Note (optional)</label>
                <input
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Concert tickets"
                  className="w-full rounded-xl border bg-background px-3.5 py-2.5 text-sm"
                />
              </div>

              <button
                type="submit"
                disabled={createMutation.isPending}
                className="w-full rounded-xl bg-primary text-primary-foreground py-3 text-sm font-semibold"
              >
                {createMutation.isPending ? 'Saving...' : 'Save loan'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Record Repayment Dialog */}
      {repayLoan && (
        <div
          className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-black/45 backdrop-blur-sm md:p-4"
          onClick={() => setRepayLoan(null)}
          role="dialog"
          aria-modal="true"
          aria-label="Record repayment"
        >
          <div
            className="w-full md:max-w-sm rounded-t-3xl md:rounded-2xl border bg-popover p-6 shadow-2xl space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold">Record repayment</h2>
                <p className="text-xs text-muted-foreground">{repayLoan.person}</p>
              </div>
              <button
                type="button"
                onClick={() => setRepayLoan(null)}
                className="rounded-full p-2 hover:bg-muted text-muted-foreground"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (Number(repayAmount) <= 0) return;
                repayMutation.mutate();
              }}
              className="space-y-4"
            >
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground">
                  Amount ({repayLoan.currency}) — partial payments allowed
                </label>
                <input
                  autoFocus
                  required
                  type="number"
                  inputMode="decimal"
                  min="0.01"
                  step="0.01"
                  value={repayAmount}
                  onChange={(e) => setRepayAmount(e.target.value)}
                  className="w-full rounded-xl border bg-background px-3.5 py-2.5 text-lg font-bold money"
                />
              </div>
              <button
                type="submit"
                disabled={repayMutation.isPending}
                className="w-full rounded-xl bg-primary text-primary-foreground py-3 text-sm font-semibold"
              >
                {repayMutation.isPending ? 'Recording...' : 'Confirm repayment'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
