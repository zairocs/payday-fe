import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { z } from 'zod';
import {
  LoanDirection,
  formatMoney,
  getLoanRemainingMinor,
  minorToMajor,
  parseMajorToMinor,
  type Loan,
} from '@/domain';
import { apiClient } from '@/lib/api/client';
import { createIdempotencyKey } from '@/lib/api/types';
import { amountField } from '@/lib/validation';
import { useAuthStore } from '@/store/authStore';
import { Button } from '@/components/ui/Button';
import { MoneyField } from '@/components/ui/Field';
import { Modal } from '@/components/ui/Modal';

const schema = z.object({ amount: amountField });
type FormValues = z.infer<typeof schema>;

export function RepaymentDialog({ loan, onClose }: { loan: Loan | null; onClose: () => void }) {
  return (
    <Modal
      open={loan !== null}
      onClose={onClose}
      title="Record repayment"
      description={
        loan
          ? loan.direction === LoanDirection.LENT
            ? `From ${loan.person} to you`
            : `From you to ${loan.person}`
          : undefined
      }
    >
      {loan && <RepaymentForm loan={loan} onDone={onClose} />}
    </Modal>
  );
}

function RepaymentForm({ loan, onDone }: { loan: Loan; onDone: () => void }) {
  const user = useAuthStore((s) => s.user);
  const queryClient = useQueryClient();
  const remaining = getLoanRemainingMinor(loan);
  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { amount: minorToMajor(remaining, loan.currency).toFixed(2) },
  });

  const mutation = useMutation({
    mutationFn: (values: FormValues) =>
      apiClient.repayLoan(
        user!.id,
        loan.id,
        parseMajorToMinor(values.amount, loan.currency),
        createIdempotencyKey(),
      ),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['loans', user?.id] });
      queryClient.invalidateQueries({ queryKey: ['dashboard', user?.id] });
      toast.success('Repayment recorded');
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
        label="Amount"
        currency={loan.currency}
        autoFocus
        hint={`${formatMoney(remaining, loan.currency, user?.locale)} still to repay. Part payments are fine.`}
        error={form.formState.errors.amount?.message}
        {...form.register('amount')}
      />
      <Button type="submit" fullWidth loading={mutation.isPending} loadingText="Recording…">
        Record repayment
      </Button>
    </form>
  );
}
