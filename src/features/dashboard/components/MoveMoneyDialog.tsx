import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { z } from 'zod';
import { BucketType, formatMoney, parseMajorToMinor } from '@/domain';
import { apiClient } from '@/lib/api/client';
import { refreshBudget } from '@/lib/api/refreshBudget';
import { useIdempotencyKey } from '@/lib/api/useIdempotencyKey';
import { amountField } from '@/lib/validation';
import { useAuthStore } from '@/store/authStore';
import { Button } from '@/components/ui/button';
import { BucketPicker } from '@/components/shared/ChoiceGroup';
import { MoneyField, TextField } from '@/components/shared/Field';
import { Modal } from '@/components/shared/Modal';
import type { BucketSummary } from '@/features/dashboard/summary';

interface MoveMoneyDialogProps {
  open: boolean;
  onClose: () => void;
  /** Spend buckets only. Locked money stays where it is. */
  buckets: BucketSummary[];
  currency: string;
}

export function MoveMoneyDialog({ open, onClose, ...rest }: MoveMoneyDialogProps) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Move money"
      description="Between spend buckets, for this month only."
    >
      <MoveMoneyForm onDone={onClose} {...rest} />
    </Modal>
  );
}

const schemaFor = (left: (id: string) => number, currency: string, money: (m: number) => string) =>
  z
    .object({
      fromBucketId: z.string().min(1, 'Choose where the money comes from.'),
      toBucketId: z.string().min(1, 'Choose where the money goes.'),
      amount: amountField,
      reason: z
        .string()
        .trim()
        .min(3, 'Enter a short reason.')
        .max(120, 'Keep the reason under 120 characters.'),
    })
    .superRefine((v, ctx) => {
      if (parseMajorToMinor(v.amount, currency) > left(v.fromBucketId)) {
        ctx.addIssue({
          code: 'custom',
          path: ['amount'],
          message: `Enter ${money(left(v.fromBucketId))} or less, the amount left in that bucket.`,
        });
      }
    });
type FormValues = z.infer<ReturnType<typeof schemaFor>>;

function MoveMoneyForm({
  onDone,
  buckets,
  currency,
}: Omit<MoveMoneyDialogProps, 'open' | 'onClose'> & { onDone: () => void }) {
  const user = useAuthStore((s) => s.user);
  const queryClient = useQueryClient();
  const keyFor = useIdempotencyKey();
  const money = (minor: number) => formatMoney(minor, currency, user?.locale);
  const left = (id: string) => buckets.find((b) => b.id === id)?.remainingMinor ?? 0;
  const options = buckets.map((b) => ({ id: b.id, name: b.name, type: BucketType.SPEND }));
  const withMoney = options.filter((b) => left(b.id) > 0);
  const leftText = (id: string) =>
    left(id) < 0
      ? { text: `${money(-left(id))} over`, over: true }
      : { text: `${money(left(id))} left`, over: false };

  const form = useForm<FormValues>({
    resolver: zodResolver(schemaFor(left, currency, money)),
    defaultValues: { fromBucketId: '', toBucketId: '', amount: '', reason: '' },
  });
  const { errors, isSubmitted } = form.formState;
  const { fromBucketId, toBucketId } = form.watch();

  const mutation = useMutation({
    mutationFn: (values: FormValues) =>
      apiClient.transferBetweenSpendBuckets(
        user!.id,
        {
          fromBucketId: values.fromBucketId,
          toBucketId: values.toBucketId,
          amountMinor: parseMajorToMinor(values.amount, currency),
          reason: values.reason,
        },
        keyFor(values),
      ),
    onSuccess: () => {
      refreshBudget(queryClient, user?.id);
      toast.success('Money moved');
      onDone();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  return (
    <form
      noValidate
      onSubmit={form.handleSubmit((values) => mutation.mutate(values))}
      className="space-y-5"
    >
      <BucketPicker
        label="From"
        buckets={withMoney}
        value={fromBucketId}
        left={leftText}
        onChange={(id) => {
          form.setValue('fromBucketId', id, { shouldValidate: isSubmitted });
          if (id === toBucketId) form.setValue('toBucketId', '');
        }}
        error={errors.fromBucketId?.message}
      />
      <BucketPicker
        label="To"
        buckets={options.filter((b) => b.id !== fromBucketId)}
        value={toBucketId}
        left={leftText}
        onChange={(id) => form.setValue('toBucketId', id, { shouldValidate: isSubmitted })}
        error={errors.toBucketId?.message}
      />
      <MoneyField
        label="Amount"
        currency={currency}
        error={errors.amount?.message}
        {...form.register('amount')}
      />
      <TextField
        label="Reason"
        placeholder="Extra groceries"
        error={errors.reason?.message}
        {...form.register('reason')}
      />
      <Button type="submit" fullWidth loading={mutation.isPending} loadingText="Moving…">
        Move money
      </Button>
    </form>
  );
}
