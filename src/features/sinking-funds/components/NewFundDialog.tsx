import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { z } from 'zod';
import {
  calculateSinkingFundMonthlyNeedMinor,
  formatMoney,
  parseMajorToMinor,
  type Bucket,
} from '@/domain';
import { apiClient } from '@/lib/api/client';
import { localMonthKey } from '@/lib/date';
import { amountField, futureMonthField, optionalAmountField } from '@/lib/validation';
import { useAuthStore } from '@/store/authStore';
import { Button } from '@/components/ui/button';
import { MoneyField, TextField } from '@/components/shared/Field';
import { Modal } from '@/components/shared/Modal';
import { MonthField } from '@/components/shared/PickerField';

const amountOf = (value: string) => Number(value.replace(/,/g, '') || 0);

const schema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, 'Enter what you’re saving for.')
      .max(60, 'Keep the name under 60 characters.'),
    target: amountField,
    saved: optionalAmountField,
    dueMonth: futureMonthField,
  })
  .refine((v) => amountOf(v.saved) <= amountOf(v.target), {
    path: ['saved'],
    message: 'This is more than the target.',
  });
type FormValues = z.infer<typeof schema>;

interface NewFundDialogProps {
  open: boolean;
  onClose: () => void;
  buckets: Bucket[];
  currency: string;
}

export function NewFundDialog({ open, onClose, ...rest }: NewFundDialogProps) {
  return (
    <Modal open={open} onClose={onClose} title="New sinking fund">
      <NewFundForm onDone={onClose} {...rest} />
    </Modal>
  );
}

function NewFundForm({
  onDone,
  buckets,
  currency,
}: {
  onDone: () => void;
  buckets: Bucket[];
  currency: string;
}) {
  const user = useAuthStore((s) => s.user);
  const queryClient = useQueryClient();
  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { name: '', target: '', saved: '', dueMonth: localMonthKey(new Date(), 6) },
  });
  const { errors } = form.formState;
  const values = form.watch();
  const monthly =
    schema.safeParse({ ...values, name: 'preview' }).success &&
    calculateSinkingFundMonthlyNeedMinor({
      targetMinor: parseMajorToMinor(values.target, currency),
      savedMinor: parseMajorToMinor(values.saved || '0', currency),
      dueMonth: values.dueMonth,
    });

  const mutation = useMutation({
    mutationFn: (v: FormValues) =>
      apiClient.createSinkingFund(user!.id, {
        name: v.name,
        targetMinor: parseMajorToMinor(v.target, currency),
        savedMinor: parseMajorToMinor(v.saved || '0', currency),
        dueMonth: v.dueMonth,
        bucketId: (buckets.find((b) => b.isDefaultSinking) ?? buckets[0])?.id ?? '',
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sinkingFunds', user?.id] });
      toast.success('Sinking fund saved');
      onDone();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  return (
    <form noValidate onSubmit={form.handleSubmit((v) => mutation.mutate(v))} className="space-y-5">
      <TextField
        label="What are you saving for?"
        placeholder="Car insurance"
        autoFocus
        error={errors.name?.message}
        {...form.register('name')}
      />
      <MoneyField
        label="Target"
        currency={currency}
        error={errors.target?.message}
        {...form.register('target')}
      />
      <MoneyField
        label="Saved so far"
        optional
        currency={currency}
        error={errors.saved?.message}
        {...form.register('saved')}
      />
      <Controller
        control={form.control}
        name="dueMonth"
        render={({ field }) => (
          <MonthField
            locale={user?.locale}
            label="Due month"
            min={localMonthKey()}
            hint={
              monthly
                ? `Set aside ${formatMoney(monthly, currency, user?.locale)} each month to get there.`
                : undefined
            }
            error={errors.dueMonth?.message}
            {...field}
          />
        )}
      />
      <Button type="submit" fullWidth loading={mutation.isPending} loadingText="Saving…">
        Save sinking fund
      </Button>
    </form>
  );
}
