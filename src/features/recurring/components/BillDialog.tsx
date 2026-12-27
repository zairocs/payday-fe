import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { z } from 'zod';
import { minorToMajor, parseMajorToMinor, type Bucket, type RecurringExpense } from '@/domain';
import { apiClient } from '@/lib/api/client';
import { amountField, bucketField, wholeNumberField } from '@/lib/validation';
import { useAuthStore } from '@/store/authStore';
import { Button } from '@/components/ui/button';
import { BucketPicker } from '@/components/shared/ChoiceGroup';
import { MoneyField, TextField } from '@/components/shared/Field';
import { Modal } from '@/components/shared/Modal';
import { DayOfMonthField } from '@/components/shared/PickerField';

const schema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Enter the bill’s name.')
    .max(60, 'Keep the name under 60 characters.'),
  amount: amountField,
  dueDay: wholeNumberField({
    min: 1,
    max: 28,
    empty: 'Enter the day it’s due.',
    range: 'Enter a day from 1 to 28.',
  }),
  bucketId: bucketField,
});
type FormValues = z.infer<typeof schema>;

interface BillDialogProps {
  open: boolean;
  onClose: () => void;
  /** The bill being edited, or null for a new one. */
  bill: RecurringExpense | null;
  buckets: Bucket[];
  currency: string;
}

export function BillDialog({ open, onClose, ...rest }: BillDialogProps) {
  return (
    <Modal open={open} onClose={onClose} title={rest.bill ? 'Edit bill' : 'New bill'}>
      <BillForm onDone={onClose} {...rest} />
    </Modal>
  );
}

function BillForm({
  onDone,
  bill,
  buckets,
  currency,
}: Omit<BillDialogProps, 'open' | 'onClose'> & { onDone: () => void }) {
  const user = useAuthStore((s) => s.user);
  const queryClient = useQueryClient();
  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: bill?.name ?? '',
      amount: bill ? minorToMajor(bill.amountMinor, bill.currency).toFixed(2) : '',
      dueDay: bill ? String(bill.dayOfMonth) : '',
      bucketId: bill?.bucketId ?? buckets[0]?.id ?? '',
    },
  });
  const { errors } = form.formState;

  const mutation = useMutation({
    mutationFn: (values: FormValues) => {
      const input = {
        name: values.name,
        amountMinor: parseMajorToMinor(values.amount, currency),
        dayOfMonth: Number(values.dueDay),
        bucketId: values.bucketId,
      };
      return bill
        ? apiClient.updateRecurring(user!.id, bill.id, input)
        : apiClient.createRecurring(user!.id, input);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['recurring', user?.id] });
      toast.success('Bill saved');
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
      <TextField
        label="Name"
        placeholder="Internet"
        autoFocus
        error={errors.name?.message}
        {...form.register('name')}
      />
      <MoneyField
        label="Amount each month"
        currency={currency}
        error={errors.amount?.message}
        {...form.register('amount')}
      />
      <Controller
        control={form.control}
        name="dueDay"
        render={({ field }) => (
          <DayOfMonthField
            label="Due day"
            hint="Day of the month, from 1 to 28."
            error={errors.dueDay?.message}
            {...field}
          />
        )}
      />
      <BucketPicker
        buckets={buckets}
        value={form.watch('bucketId')}
        onChange={(id) =>
          form.setValue('bucketId', id, { shouldDirty: true, shouldValidate: true })
        }
        hint="Payments come out of this bucket."
        error={errors.bucketId?.message}
      />
      <Button type="submit" fullWidth loading={mutation.isPending} loadingText="Saving…">
        Save bill
      </Button>
    </form>
  );
}
