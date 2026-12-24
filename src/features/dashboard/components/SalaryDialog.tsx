import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { z } from 'zod';
import { parseMajorToMinor } from '@/domain';
import { apiClient } from '@/lib/api/client';
import { createIdempotencyKey } from '@/lib/api/types';
import { amountField } from '@/lib/validation';
import { useAuthStore } from '@/store/authStore';
import { Button } from '@/components/ui/Button';
import { MoneyField } from '@/components/ui/Field';
import { Modal } from '@/components/ui/Modal';

const schema = z.object({ amount: amountField });
type FormValues = z.infer<typeof schema>;

interface SalaryDialogProps {
  open: boolean;
  onClose: () => void;
  currentMonthLabel: string | null;
}

export function SalaryDialog({ open, onClose, currentMonthLabel }: SalaryDialogProps) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Salary received"
      description={
        currentMonthLabel
          ? `This closes ${currentMonthLabel} and splits the new salary across your buckets.`
          : 'Your salary is split across your buckets to start the month.'
      }
    >
      <SalaryForm onDone={onClose} />
    </Modal>
  );
}

function SalaryForm({ onDone }: { onDone: () => void }) {
  const user = useAuthStore((s) => s.user);
  const queryClient = useQueryClient();
  const currency = user?.currency ?? 'PKR';
  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { amount: '' },
  });

  const mutation = useMutation({
    mutationFn: (values: FormValues) =>
      apiClient.startSalaryMonth(
        user!.id,
        { incomeMinor: parseMajorToMinor(values.amount, currency) },
        createIdempotencyKey(),
      ),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['dashboard', user?.id] });
      toast.success('New budget month started');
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
      <MoneyField
        label="Amount received"
        currency={currency}
        autoFocus
        error={form.formState.errors.amount?.message}
        {...form.register('amount')}
      />
      <Button type="submit" fullWidth loading={mutation.isPending} loadingText="Starting…">
        Start budget month
      </Button>
    </form>
  );
}
