import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Trash2 } from 'lucide-react';
import { formatMoney } from '@/domain';
import { apiClient } from '@/lib/api/client';
import { useAuthStore } from '@/store/authStore';

function monthsUntil(dueMonth: string): number {
  const [y, m] = dueMonth.split('-').map(Number);
  if (!y || !m) return 1;
  const now = new Date();
  const diff = (y - now.getFullYear()) * 12 + (m - (now.getMonth() + 1));
  return Math.max(1, diff);
}

export function SinkingFundsPage() {
  const user = useAuthStore((s) => s.user);
  const queryClient = useQueryClient();
  const [name, setName] = useState('');
  const [target, setTarget] = useState('');
  const [saved, setSaved] = useState('0');
  const [dueMonth, setDueMonth] = useState('2027-06');

  const { data: funds = [] } = useQuery({
    queryKey: ['sinkingFunds', user?.id],
    queryFn: () => apiClient.listSinkingFunds(user!.id),
    enabled: Boolean(user),
  });
  const { data: buckets = [] } = useQuery({
    queryKey: ['buckets', user?.id],
    queryFn: () => apiClient.getBuckets(user!.id),
    enabled: Boolean(user),
  });

  const totalMonthlyNeed = funds.reduce((sum, f) => {
    const remaining = Math.max(0, f.targetMinor - f.savedMinor);
    return sum + Math.ceil(remaining / monthsUntil(f.dueMonth));
  }, 0);

  const createMutation = useMutation({
    mutationFn: () => {
      const sinkingBucket = buckets.find((b) => b.isDefaultSinking) ?? buckets[0];
      return apiClient.createSinkingFund(user!.id, {
        name,
        targetMinor: Math.round(Number(target) * 100),
        savedMinor: Math.round(Number(saved) * 100),
        dueMonth,
        bucketId: sinkingBucket?.id ?? '',
      });
    },
    onSuccess: () => {
      setName('');
      setTarget('');
      setSaved('0');
      queryClient.invalidateQueries({ queryKey: ['sinkingFunds', user?.id] });
      toast.success('Sinking fund created');
    },
  });

  const contributeMutation = useMutation({
    mutationFn: ({ id, amountMinor }: { id: string; amountMinor: number }) =>
      apiClient.addSinkingContribution(user!.id, id, amountMinor),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sinkingFunds', user?.id] });
      toast.success("Added this month's amount");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiClient.deleteSinkingFund(user!.id, id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sinkingFunds', user?.id] });
      toast.success('Sinking fund deleted');
    },
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Sinking funds</h1>
          <p className="text-sm text-muted-foreground">
            Save monthly for known upcoming expenses.
          </p>
        </div>
        <div className="rounded-xl border bg-card px-4 py-2">
          <div className="text-xs text-muted-foreground">Total monthly need</div>
          <div className="text-lg font-bold">
            {formatMoney(totalMonthlyNeed, funds[0]?.currency ?? user?.currency ?? 'PKR', user?.locale)}
          </div>
        </div>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!name.trim() || Number(target) <= 0) return;
          createMutation.mutate();
        }}
        className="rounded-xl border bg-card p-4 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
      >
        <div className="space-y-1">
          <label className="text-xs font-medium text-muted-foreground">Name</label>
          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Car insurance"
            className="w-full rounded-lg border bg-background px-3 py-2 text-sm"
          />
        </div>
        <div className="space-y-1">
          <label className="text-xs font-medium text-muted-foreground">Target</label>
          <input
            required
            type="number"
            min="1"
            step="0.01"
            value={target}
            onChange={(e) => setTarget(e.target.value)}
            className="w-full rounded-lg border bg-background px-3 py-2 text-sm"
          />
        </div>
        <div className="space-y-1">
          <label className="text-xs font-medium text-muted-foreground">Saved so far</label>
          <input
            type="number"
            min="0"
            step="0.01"
            value={saved}
            onChange={(e) => setSaved(e.target.value)}
            className="w-full rounded-lg border bg-background px-3 py-2 text-sm"
          />
        </div>
        <div className="space-y-1">
          <label className="text-xs font-medium text-muted-foreground">Due month</label>
          <input
            type="month"
            value={dueMonth}
            onChange={(e) => setDueMonth(e.target.value)}
            className="w-full rounded-lg border bg-background px-3 py-2 text-sm"
          />
        </div>
        <button
          type="submit"
          className="sm:col-span-4 rounded-lg bg-primary text-primary-foreground px-4 py-2 text-sm font-medium"
        >
          Add sinking fund
        </button>
      </form>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {funds.map((f) => {
          const months = monthsUntil(f.dueMonth);
          const remaining = Math.max(0, f.targetMinor - f.savedMinor);
          const monthlyNeed = Math.ceil(remaining / months);
          const pct = Math.min(100, Math.round((f.savedMinor / Math.max(1, f.targetMinor)) * 100));
          return (
            <div key={f.id} className="rounded-xl border bg-card p-4 space-y-3">
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="font-semibold">{f.name}</h3>
                  <p className="text-xs text-muted-foreground">
                    Due {f.dueMonth} · {months} mo left
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => deleteMutation.mutate(f.id)}
                  className="text-muted-foreground hover:text-destructive"
                  aria-label="Delete sinking fund"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
              <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
                <div className="h-full bg-primary transition-all" style={{ width: `${pct}%` }} />
              </div>
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>
                  {formatMoney(f.savedMinor, f.currency, user?.locale)} /{' '}
                  {formatMoney(f.targetMinor, f.currency, user?.locale)}
                </span>
                <span>{pct}%</span>
              </div>
              {remaining > 0 && (
                <button
                  type="button"
                  onClick={() => contributeMutation.mutate({ id: f.id, amountMinor: monthlyNeed })}
                  className="w-full rounded-lg border py-1.5 text-xs font-medium hover:bg-accent"
                >
                  Add this month’s amount ({formatMoney(monthlyNeed, f.currency, user?.locale)})
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
