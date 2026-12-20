import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Clock, Check, X } from 'lucide-react';
import { WaitItemStatus, formatMoney } from '@/domain';
import { apiClient } from '@/lib/api/client';
import { useAuthStore } from '@/store/authStore';

export function WaitQueuePage() {
  const user = useAuthStore((s) => s.user);
  const queryClient = useQueryClient();
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [expectedUses, setExpectedUses] = useState('50');
  const [bucketId, setBucketId] = useState('');

  const { data: items = [] } = useQuery({
    queryKey: ['waitQueue', user?.id],
    queryFn: () => apiClient.listWaitItems(user!.id),
    enabled: Boolean(user),
  });
  const { data: buckets = [] } = useQuery({
    queryKey: ['buckets', user?.id],
    queryFn: () => apiClient.getBuckets(user!.id),
    enabled: Boolean(user),
  });

  const savedByWaiting = items
    .filter((i) => i.status === WaitItemStatus.DROPPED)
    .reduce((sum, i) => sum + i.priceMinor, 0);

  const createMutation = useMutation({
    mutationFn: () =>
      apiClient.createWaitItem(user!.id, {
        name,
        priceMinor: Math.round(Number(price) * 100),
        expectedUses: Math.max(1, Number(expectedUses)),
        bucketId: bucketId || buckets[0]?.id || '',
      }),
    onSuccess: () => {
      setName('');
      setPrice('');
      queryClient.invalidateQueries({ queryKey: ['waitQueue', user?.id] });
      toast.success('Added to 7-day wait queue');
    },
  });

  const resolveMutation = useMutation({
    mutationFn: ({ id, action }: { id: string; action: 'BUY' | 'DROP' }) =>
      apiClient.resolveWaitItem(user!.id, id, action),
    onSuccess: (_data, vars) => {
      queryClient.invalidateQueries({ queryKey: ['waitQueue', user?.id] });
      queryClient.invalidateQueries({ queryKey: ['dashboard', user?.id] });
      toast.success(vars.action === 'BUY' ? 'Purchased and logged as expense' : 'Dropped — saved!');
    },
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">7-day wait queue</h1>
          <p className="text-sm text-muted-foreground">
            Pause before buying non-essentials and check the cost per use.
          </p>
        </div>
        <div className="rounded-xl border bg-emerald-500/10 border-emerald-500/30 px-4 py-2">
          <div className="text-xs text-muted-foreground">Saved by waiting</div>
          <div className="text-lg font-bold text-emerald-600 dark:text-emerald-400">
            {formatMoney(savedByWaiting, items[0]?.currency ?? user?.currency ?? 'PKR', user?.locale)}
          </div>
        </div>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!name.trim() || Number(price) <= 0) return;
          createMutation.mutate();
        }}
        className="rounded-xl border bg-card p-4 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
      >
        <div className="space-y-1">
          <label className="text-xs font-medium text-muted-foreground">Item</label>
          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Headphones"
            className="w-full rounded-lg border bg-background px-3 py-2 text-sm"
          />
        </div>
        <div className="space-y-1">
          <label className="text-xs font-medium text-muted-foreground">Price</label>
          <input
            required
            type="number"
            min="0.01"
            step="0.01"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            className="w-full rounded-lg border bg-background px-3 py-2 text-sm"
          />
        </div>
        <div className="space-y-1">
          <label className="text-xs font-medium text-muted-foreground">Expected uses</label>
          <input
            type="number"
            min="1"
            value={expectedUses}
            onChange={(e) => setExpectedUses(e.target.value)}
            className="w-full rounded-lg border bg-background px-3 py-2 text-sm"
          />
        </div>
        <div className="space-y-1">
          <label className="text-xs font-medium text-muted-foreground">Bucket</label>
          <select
            value={bucketId || buckets[0]?.id || ''}
            onChange={(e) => setBucketId(e.target.value)}
            className="w-full rounded-lg border bg-background px-3 py-2 text-sm"
          >
            {buckets.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </div>
        <button
          type="submit"
          className="sm:col-span-4 rounded-lg bg-primary text-primary-foreground px-4 py-2 text-sm font-medium"
        >
          Add to wait queue
        </button>
      </form>

      <div className="space-y-3">
        {items.length === 0 ? (
          <div className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">
            Your wait queue is empty.
          </div>
        ) : (
          items.map((item) => {
            const costPerUse = Math.round(item.priceMinor / Math.max(1, item.expectedUses));
            const isWaiting = item.status === WaitItemStatus.WAITING;
            return (
              <div
                key={item.id}
                className="rounded-xl border bg-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-medium">{item.name}</span>
                    <span className="text-xs rounded-full px-2 py-0.5 border">{item.status}</span>
                  </div>
                  <div className="text-xs text-muted-foreground flex items-center gap-3">
                    <span>{formatMoney(item.priceMinor, item.currency, user?.locale)}</span>
                    <span>
                      Cost/use: {formatMoney(costPerUse, item.currency, user?.locale)} ({item.expectedUses} uses)
                    </span>
                    {isWaiting && (
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3 w-3" /> Until {item.waitUntil.slice(0, 10)}
                      </span>
                    )}
                  </div>
                </div>
                {isWaiting && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => resolveMutation.mutate({ id: item.id, action: 'BUY' })}
                      className="inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-medium hover:bg-accent"
                    >
                      <Check className="h-3.5 w-3.5" /> Buy & log
                    </button>
                    <button
                      type="button"
                      onClick={() => resolveMutation.mutate({ id: item.id, action: 'DROP' })}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 text-white px-3 py-1.5 text-xs font-medium hover:opacity-90"
                    >
                      <X className="h-3.5 w-3.5" /> Drop it
                    </button>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
