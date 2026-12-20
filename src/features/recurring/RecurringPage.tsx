import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as Dialog from '@radix-ui/react-dialog';
import { toast } from 'sonner';
import { CheckCircle2, Pencil, Plus, Repeat, Trash2, X } from 'lucide-react';
import { formatMoney, RecurringExpense } from '@/domain';
import { apiClient } from '@/lib/api/client';
import { createIdempotencyKey } from '@/lib/api/types';
import { useAuthStore } from '@/store/authStore';

export function RecurringPage() {
  const user = useAuthStore((s) => s.user);
  const queryClient = useQueryClient();

  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<RecurringExpense | null>(null);
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [bucketId, setBucketId] = useState('');

  function openCreateModal() {
    setEditing(null);
    setName('');
    setAmount('');
    setBucketId(buckets[0]?.id ?? '');
    setOpen(true);
  }

  function openEditModal(item: RecurringExpense) {
    setEditing(item);
    setName(item.name);
    setAmount((item.amountMinor / 100).toFixed(2));
    setBucketId(item.bucketId);
    setOpen(true);
  }

  const currentMonthKey = new Date().toISOString().slice(0, 7);

  const { data: items = [] } = useQuery({
    queryKey: ['recurring', user?.id],
    queryFn: () => apiClient.listRecurring(user!.id),
    enabled: Boolean(user),
  });
  const { data: buckets = [] } = useQuery({
    queryKey: ['buckets', user?.id],
    queryFn: () => apiClient.getBuckets(user!.id),
    enabled: Boolean(user),
  });

  const currency = items[0]?.currency ?? user?.currency ?? 'PKR';
  const locale = user?.locale ?? 'en-US';
  const monthlyTotal = items.reduce((sum, i) => sum + i.amountMinor, 0);

  const saveMutation = useMutation({
    mutationFn: () => {
      const payload = {
        name,
        amountMinor: Math.round(Number(amount) * 100),
        bucketId: bucketId || buckets[0]?.id || '',
      };
      if (editing) {
        return apiClient.updateRecurring(user!.id, editing.id, payload);
      }
      return apiClient.createRecurring(user!.id, { ...payload, dayOfMonth: 1 });
    },
    onSuccess: () => {
      setEditing(null);
      setName('');
      setAmount('');
      setOpen(false);
      queryClient.invalidateQueries({ queryKey: ['recurring', user?.id] });
      toast.success(editing ? 'Recurring bill updated' : 'Recurring bill saved');
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const payNowMutation = useMutation({
    mutationFn: (item: RecurringExpense) =>
      apiClient.addExpense(
        user!.id,
        {
          bucketId: item.bucketId,
          amountMinor: item.amountMinor,
          note: `Recurring: ${item.name}`,
        },
        createIdempotencyKey(),
      ),
    onSuccess: (_data, item) => {
      queryClient.invalidateQueries({ queryKey: ['dashboard', user?.id] });
      queryClient.invalidateQueries({ queryKey: ['expenses', user?.id] });
      queryClient.invalidateQueries({ queryKey: ['reports', user?.id] });
      toast.success(`Paid ${item.name} — deducted from bucket`);
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiClient.deleteRecurring(user!.id, id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['recurring', user?.id] });
      toast.success('Recurring bill removed');
    },
  });

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Recurring expenses</h1>
          <p className="text-sm text-muted-foreground">
            Save your regular bills and click <strong>Pay now</strong> to deduct them anytime.
          </p>
        </div>

        <Dialog.Root open={open} onOpenChange={setOpen}>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 rounded-xl bg-primary text-primary-foreground px-4 py-2.5 text-sm font-semibold hover:opacity-95 shadow-sm"
          >
            <Plus className="h-4 w-4" />
            New recurring bill
          </button>

          <Dialog.Portal>
            <Dialog.Overlay className="fixed inset-0 z-50 bg-black/45 backdrop-blur-sm" />
            <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-2xl border bg-popover p-6 shadow-2xl space-y-5">
              <div className="flex items-center justify-between">
                <div>
                  <Dialog.Title className="text-lg font-bold">
                    {editing ? 'Edit recurring bill' : 'New recurring bill'}
                  </Dialog.Title>
                  <Dialog.Description className="text-xs text-muted-foreground">
                    Saved bills stay ready for one-click payment each month.
                  </Dialog.Description>
                </div>
                <Dialog.Close asChild>
                  <button
                    type="button"
                    className="rounded-full p-2 hover:bg-muted text-muted-foreground"
                    aria-label="Close"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </Dialog.Close>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!name.trim() || Number(amount) <= 0) return;
                  saveMutation.mutate();
                }}
                className="space-y-4"
              >
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-muted-foreground">Bill name</label>
                  <input
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Internet plan, Gym, Rent..."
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

                <button
                  type="submit"
                  disabled={saveMutation.isPending}
                  className="w-full rounded-xl bg-primary text-primary-foreground py-3 text-sm font-semibold disabled:opacity-50"
                >
                  {saveMutation.isPending ? 'Saving...' : editing ? 'Update bill' : 'Save bill'}
                </button>
              </form>
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
      </div>

      {/* Summary Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="fintech-card p-5 space-y-1">
          <div className="text-xs font-medium text-muted-foreground">Total monthly recurring</div>
          <div className="text-2xl font-bold money">{formatMoney(monthlyTotal, currency, locale)}</div>
        </div>
        <div className="fintech-card p-5 space-y-1">
          <div className="text-xs font-medium text-muted-foreground">Saved bills</div>
          <div className="text-2xl font-bold money">{items.length}</div>
        </div>
      </div>

      {/* List */}
      {items.length === 0 ? (
        <div className="fintech-card p-10 text-center space-y-3">
          <div className="mx-auto h-12 w-12 rounded-2xl bg-primary-soft text-primary flex items-center justify-center">
            <Repeat className="h-6 w-6" />
          </div>
          <div className="font-semibold">No recurring bills yet</div>
          <p className="text-sm text-muted-foreground">
            Add your fixed bills so you can pay them with one click.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {items.map((item) => {
            const bucket = buckets.find((b) => b.id === item.bucketId);
            const paidThisMonth = item.lastLoggedMonthKey === currentMonthKey;
            return (
              <div
                key={item.id}
                className="fintech-card-hover p-5 flex items-center justify-between gap-4"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold truncate">{item.name}</span>
                    {paidThisMonth && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20">
                        <CheckCircle2 className="h-3 w-3" /> Paid
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-muted-foreground flex items-center gap-1.5">
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: bucket?.color ?? '#0d9488' }}
                    />
                    {bucket?.name ?? 'Bucket'}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-bold money mr-1">
                    {formatMoney(item.amountMinor, item.currency, locale)}
                  </span>
                  <button
                    type="button"
                    onClick={() => payNowMutation.mutate(item)}
                    disabled={payNowMutation.isPending}
                    className="rounded-xl bg-primary text-primary-foreground px-3.5 py-2 text-xs font-semibold hover:opacity-95 disabled:opacity-50 whitespace-nowrap"
                  >
                    Pay now
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditModal(item)}
                    aria-label="Edit recurring expense"
                    className="rounded-xl border p-2 text-muted-foreground hover:text-foreground hover:bg-muted"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteMutation.mutate(item.id)}
                    aria-label="Delete recurring expense"
                    className="rounded-xl border p-2 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
