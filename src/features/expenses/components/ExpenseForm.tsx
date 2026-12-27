import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { z } from 'zod';
import {
  BucketType,
  WAIT_QUEUE_DAYS,
  formatMoney,
  minorToMajor,
  parseMajorToMinor,
  type Expense,
} from '@/domain';
import { apiClient } from '@/lib/api/client';
import { refreshBudget } from '@/lib/api/refreshBudget';
import { useIdempotencyKey } from '@/lib/api/useIdempotencyKey';
import { amountField, bucketField } from '@/lib/validation';
import { useAuthStore } from '@/store/authStore';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { BucketPicker } from '@/components/shared/ChoiceGroup';
import { MoneyField, TextField } from '@/components/shared/Field';
import { summariseBuckets } from '@/features/dashboard/summary';

const schema = z.object({
  amount: amountField,
  bucketId: bucketField,
  note: z.string().trim().max(120, 'Keep the note under 120 characters.'),
});
type FormValues = z.infer<typeof schema>;

/** Adds an expense, or edits the one given. */
export function ExpenseForm({ expense, onDone }: { expense?: Expense; onDone: () => void }) {
  const user = useAuthStore((s) => s.user);
  const queryClient = useQueryClient();
  const keyFor = useIdempotencyKey();

  const { data, isLoading } = useQuery({
    queryKey: ['dashboard', user?.id],
    queryFn: () => apiClient.getDashboard(user!.id),
    enabled: Boolean(user),
  });
  const buckets = data?.buckets ?? [];
  const currency = expense?.currency ?? data?.activeMonth?.currency ?? user?.currency ?? 'PKR';
  const money = (minor: number) => formatMoney(minor, currency, user?.locale);
  // While editing, an expense doesn't count against its own bucket.
  const leftIn = new Map(
    summariseBuckets(
      data?.allocations ?? [],
      (data?.expenses ?? []).filter((e) => e.id !== expense?.id),
    ).map((b) => [b.id, b.remainingMinor]),
  );

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    values: expense
      ? {
          amount: minorToMajor(Math.abs(expense.amountMinor), currency).toFixed(2),
          note: expense.note,
          bucketId: expense.bucketId,
        }
      : {
          amount: '',
          note: '',
          bucketId: buckets.find((b) => b.type === BucketType.SPEND)?.id ?? buckets[0]?.id ?? '',
        },
    resetOptions: { keepDirtyValues: true },
  });
  const { errors } = form.formState;
  const { amount, bucketId } = form.watch();
  const amountMinor = amountField.safeParse(amount).success
    ? parseMajorToMinor(amount, currency)
    : 0;

  const saveMutation = useMutation({
    mutationFn: (values: FormValues) => {
      const input = {
        bucketId: values.bucketId,
        amountMinor: parseMajorToMinor(values.amount, currency),
        note: values.note || 'Quick expense',
      };
      return expense
        ? apiClient.updateExpense(user!.id, expense.id, input)
        : apiClient.addExpense(user!.id, input, keyFor(input));
    },
    onSuccess: () => {
      refreshBudget(queryClient, user?.id);
      toast.success(expense ? 'Expense saved' : 'Expense added');
      onDone();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const waitMutation = useMutation({
    mutationFn: (values: FormValues) =>
      apiClient.createWaitItem(user!.id, {
        name: values.note,
        priceMinor: parseMajorToMinor(values.amount, currency),
        bucketId: values.bucketId,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['waitQueue', user?.id] });
      toast.success('Added to wait queue');
      onDone();
    },
    onError: (err: Error) => toast.error(err.message),
  });
  const threshold = user?.waitThresholdMinor ?? 0;
  const suggestWait = !expense && threshold > 0 && amountMinor >= threshold;
  const waitInstead = form.handleSubmit((values) => {
    if (values.note) waitMutation.mutate(values);
    else form.setError('note', { message: 'Enter what you want to buy.' }, { shouldFocus: true });
  });

  const chosen = buckets.find((b) => b.id === bucketId);
  const leftBefore = leftIn.get(bucketId);
  let hint: string | undefined;
  if (chosen && leftBefore !== undefined && amountMinor > 0) {
    const after = leftBefore - amountMinor;
    hint =
      after >= 0
        ? `${chosen.name} will have ${money(after)} left.`
        : `This puts ${chosen.name} ${money(-after)} over budget.`;
  }

  return (
    <form
      noValidate
      onSubmit={form.handleSubmit((values) => saveMutation.mutate(values))}
      className="space-y-5"
    >
      <MoneyField
        label="Amount"
        currency={currency}
        autoFocus
        error={errors.amount?.message}
        {...form.register('amount')}
      />
      {isLoading ? (
        <div role="status" aria-label="Loading buckets">
          <Skeleton className="mb-1.5 h-5 w-16" />
          <div className="grid grid-cols-2 gap-2">
            {Array.from({ length: 6 }, (_, i) => (
              <Skeleton key={i} className="h-14" />
            ))}
          </div>
        </div>
      ) : buckets.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          This account has no buckets yet, so there’s nowhere to log an expense.
        </p>
      ) : (
        <BucketPicker
          buckets={buckets}
          value={bucketId}
          onChange={(id) =>
            form.setValue('bucketId', id, { shouldDirty: true, shouldValidate: true })
          }
          left={(id) => {
            const minor = leftIn.get(id);
            if (minor === undefined) return undefined;
            return minor < 0
              ? { text: `${money(-minor)} over`, over: true }
              : { text: `${money(minor)} left`, over: false };
          }}
          hint={hint}
          error={errors.bucketId?.message}
        />
      )}
      <TextField
        label="Note"
        optional
        placeholder="Groceries"
        error={errors.note?.message}
        {...form.register('note')}
      />
      {suggestWait && (
        <div className="rounded-md border bg-surface-raised p-3 text-sm">
          <p className="font-medium">Not essential?</p>
          <p className="text-muted-foreground">
            Give it {WAIT_QUEUE_DAYS} days in the wait queue, then decide.
          </p>
          <Button
            variant="outline"
            size="sm"
            className="mt-2.5"
            disabled={saveMutation.isPending}
            loading={waitMutation.isPending}
            onClick={() => void waitInstead()}
          >
            Add to wait queue instead
          </Button>
        </div>
      )}
      <Button
        type="submit"
        fullWidth
        disabled={waitMutation.isPending}
        loading={saveMutation.isPending}
        loadingText={expense ? 'Saving…' : 'Adding…'}
      >
        {expense ? 'Save changes' : 'Add expense'}
      </Button>
    </form>
  );
}
