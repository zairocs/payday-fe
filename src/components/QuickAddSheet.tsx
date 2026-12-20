import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { X } from 'lucide-react';
import { BucketType } from '@/domain';
import { apiClient } from '@/lib/api/client';
import { createIdempotencyKey } from '@/lib/api/types';
import { useAuthStore } from '@/store/authStore';

interface QuickAddSheetProps {
  open: boolean;
  onClose: () => void;
}

export function QuickAddSheet({ open, onClose }: QuickAddSheetProps) {
  const user = useAuthStore((s) => s.user);
  const queryClient = useQueryClient();
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [selectedBucketId, setSelectedBucketId] = useState('');

  const { data: buckets = [], isLoading: loadingBuckets } = useQuery({
    queryKey: ['buckets', user?.id],
    queryFn: () => apiClient.getBuckets(user!.id),
    enabled: Boolean(user && open),
  });

  const spendBuckets = buckets.filter((b) => b.type === BucketType.SPEND);
  const activeBucketId = selectedBucketId || spendBuckets[0]?.id || buckets[0]?.id || '';

  const addMutation = useMutation({
    mutationFn: () =>
      apiClient.addExpense(
        user!.id,
        {
          bucketId: activeBucketId,
          amountMinor: Math.round(Number(amount) * 100),
          note: note.trim() || 'Quick expense',
        },
        createIdempotencyKey(),
      ),
    onSuccess: () => {
      setAmount('');
      setNote('');
      queryClient.invalidateQueries({ queryKey: ['dashboard', user?.id] });
      queryClient.invalidateQueries({ queryKey: ['reports', user?.id] });
      toast.success('Expense logged');
      onClose();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-black/45 backdrop-blur-sm md:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Quick add expense"
    >
      <div
        className="w-full md:max-w-md rounded-t-3xl md:rounded-2xl border border-border/80 bg-popover p-6 shadow-2xl space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold tracking-tight">Quick add</h2>
            <p className="text-xs text-muted-foreground">Log an expense in seconds</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-2 hover:bg-muted text-muted-foreground"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!activeBucketId || Number(amount) <= 0) return;
            addMutation.mutate();
          }}
          className="space-y-4"
        >
          <div className="rounded-2xl bg-muted/60 px-4 py-3 flex items-baseline gap-2 border border-border/60 transition-shadow focus-within:ring-2 focus-within:ring-ring focus-within:border-primary/50">
            <span className="text-lg font-semibold text-muted-foreground">
              {user?.currency ?? 'PKR'}
            </span>
            <input
              autoFocus
              type="number"
              inputMode="decimal"
              min="0.01"
              step="0.01"
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0.00"
              className="w-full bg-transparent text-4xl font-bold money outline-none focus-visible:ring-0 focus-visible:ring-offset-0"
            />
          </div>

          <div className="space-y-2">
            <span className="text-xs font-medium text-muted-foreground">Bucket</span>
            {loadingBuckets ? (
              <p className="text-xs text-muted-foreground">Loading buckets...</p>
            ) : buckets.length === 0 ? (
              <p className="text-xs text-amber-600 dark:text-amber-400">
                No buckets found for this account. Sign in as Demo User or create buckets in Settings.
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {buckets.map((b) => {
                  const selected = activeBucketId === b.id;
                  return (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => setSelectedBucketId(b.id)}
                      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium border transition-colors ${
                        selected
                          ? 'bg-primary text-primary-foreground border-primary'
                          : 'bg-background hover:bg-accent border-border'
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
            )}
          </div>

          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Note (e.g. Coffee, groceries)"
            className="w-full rounded-xl border bg-background px-3.5 py-2.5 text-sm outline-none focus:ring-2 focus:ring-ring"
          />

          <button
            type="submit"
            disabled={addMutation.isPending || Number(amount) <= 0}
            className="w-full rounded-xl bg-primary text-primary-foreground py-3 text-sm font-semibold hover:opacity-95 disabled:opacity-50 transition-opacity"
          >
            {addMutation.isPending ? 'Saving...' : 'Save expense'}
          </button>
        </form>
      </div>
    </div>
  );
}
