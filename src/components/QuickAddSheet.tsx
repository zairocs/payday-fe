import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { z } from 'zod';
import { BucketType, parseMajorToMinor } from '@/domain';
import { apiClient } from '@/lib/api/client';
import { createIdempotencyKey } from '@/lib/api/types';
import { amountField, bucketField } from '@/lib/validation';
import { useAuthStore } from '@/store/authStore';
import { Button } from '@/components/ui/Button';
import { BucketPicker } from '@/components/ui/ChoiceGroup';
import { MoneyField, TextField } from '@/components/ui/Field';
import { Modal } from '@/components/ui/Modal';

const schema = z.object({
  amount: amountField,
  bucketId: bucketField,
  note: z.string().trim().max(120, 'Keep the note under 120 characters.'),
});
type FormValues = z.infer<typeof schema>;

interface QuickAddSheetProps {
  open: boolean;
  onClose: () => void;
}

export function QuickAddSheet({ open, onClose }: QuickAddSheetProps) {
  return (
    <Modal open={open} onClose={onClose} title="Add expense">
      <QuickAddForm onDone={onClose} />
    </Modal>
  );
}

function QuickAddForm({ onDone }: { onDone: () => void }) {
  const user = useAuthStore((s) => s.user);
  const queryClient = useQueryClient();
  const currency = user?.currency ?? 'PKR';

  const { data: buckets = [], isLoading } = useQuery({
    queryKey: ['buckets', user?.id],
    queryFn: () => apiClient.getBuckets(user!.id),
    enabled: Boolean(user),
  });
  const defaultBucketId =
    buckets.find((b) => b.type === BucketType.SPEND)?.id ?? buckets[0]?.id ?? '';

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    values: { amount: '', note: '', bucketId: defaultBucketId },
    resetOptions: { keepDirtyValues: true },
  });
  const { errors } = form.formState;

  const addMutation = useMutation({
    mutationFn: (values: FormValues) =>
      apiClient.addExpense(
        user!.id,
        {
          bucketId: values.bucketId,
          amountMinor: parseMajorToMinor(values.amount, currency),
          note: values.note || 'Quick expense',
        },
        createIdempotencyKey(),
      ),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['dashboard', user?.id] });
      queryClient.invalidateQueries({ queryKey: ['reports', user?.id] });
      toast.success('Expense added');
      onDone();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  return (
    <form
      noValidate
      onSubmit={form.handleSubmit((values) => addMutation.mutate(values))}
      className="space-y-5"
    >
      <MoneyField
        label="Amount"
        currency={currency}
        autoFocus
        error={errors.amount?.message}
        {...form.register('amount')}
      />
      {!isLoading && buckets.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          This account has no buckets yet, so there’s nowhere to log an expense.
        </p>
      ) : (
        <BucketPicker
          buckets={buckets}
          value={form.watch('bucketId')}
          onChange={(id) =>
            form.setValue('bucketId', id, { shouldDirty: true, shouldValidate: true })
          }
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
      <Button type="submit" fullWidth loading={addMutation.isPending} loadingText="Adding…">
        Add expense
      </Button>
    </form>
  );
}
