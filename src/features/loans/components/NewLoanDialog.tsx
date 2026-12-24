import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { z } from 'zod';
import { LoanDirection, parseMajorToMinor, type Bucket } from '@/domain';
import { apiClient } from '@/lib/api/client';
import { amountField, bucketField } from '@/lib/validation';
import { useAuthStore } from '@/store/authStore';
import { Button } from '@/components/ui/Button';
import { BucketPicker, Segmented } from '@/components/ui/ChoiceGroup';
import { MoneyField, TextField } from '@/components/ui/Field';
import { Modal } from '@/components/ui/Modal';

const schema = z.object({
  direction: z.nativeEnum(LoanDirection),
  person: z
    .string()
    .trim()
    .min(1, 'Enter the person’s name.')
    .max(60, 'Keep the name under 60 characters.'),
  amount: amountField,
  bucketId: bucketField,
  note: z.string().trim().max(120, 'Keep the note under 120 characters.'),
});
type FormValues = z.infer<typeof schema>;

const DIRECTIONS = [
  { value: LoanDirection.LENT, label: 'I lent' },
  { value: LoanDirection.BORROWED, label: 'I borrowed' },
] as const;

interface NewLoanDialogProps {
  open: boolean;
  onClose: () => void;
  buckets: Bucket[];
  currency: string;
}

export function NewLoanDialog({ open, onClose, ...rest }: NewLoanDialogProps) {
  return (
    <Modal open={open} onClose={onClose} title="New loan">
      <NewLoanForm onDone={onClose} {...rest} />
    </Modal>
  );
}

function NewLoanForm({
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
    defaultValues: {
      direction: LoanDirection.LENT,
      person: '',
      amount: '',
      bucketId: buckets[0]?.id ?? '',
      note: '',
    },
  });
  const { errors } = form.formState;
  const direction = form.watch('direction');
  const lent = direction === LoanDirection.LENT;

  const mutation = useMutation({
    mutationFn: (values: FormValues) =>
      apiClient.createLoan(user!.id, {
        direction: values.direction,
        person: values.person,
        principalMinor: parseMajorToMinor(values.amount, currency),
        bucketId: values.bucketId,
        note: values.note,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['loans', user?.id] });
      queryClient.invalidateQueries({ queryKey: ['dashboard', user?.id] });
      toast.success('Loan saved');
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
      <Segmented
        label="Loan type"
        hideLabel
        options={DIRECTIONS}
        value={direction}
        onChange={(value) => form.setValue('direction', value)}
      />
      <MoneyField
        label="Amount"
        currency={currency}
        autoFocus
        error={errors.amount?.message}
        {...form.register('amount')}
      />
      <TextField
        label={lent ? 'Who did you lend to?' : 'Who did you borrow from?'}
        autoComplete="off"
        error={errors.person?.message}
        {...form.register('person')}
      />
      <BucketPicker
        buckets={buckets}
        value={form.watch('bucketId')}
        onChange={(id) => form.setValue('bucketId', id, { shouldValidate: true })}
        hint={
          lent
            ? 'The amount comes out of this bucket now. Repayments go back in.'
            : 'Repayments you make come out of this bucket.'
        }
        error={errors.bucketId?.message}
      />
      <TextField
        label="Note"
        optional
        placeholder="What it was for"
        error={errors.note?.message}
        {...form.register('note')}
      />
      <Button type="submit" fullWidth loading={mutation.isPending} loadingText="Saving…">
        Save loan
      </Button>
    </form>
  );
}
