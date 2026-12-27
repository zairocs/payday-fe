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
import { refreshBudget } from '@/lib/api/refreshBudget';
import { useIdempotencyKey } from '@/lib/api/useIdempotencyKey';
import { amountField } from '@/lib/validation';
import { useAuthStore } from '@/store/authStore';
import { Button } from '@/components/ui/button';
import { MoneyField } from '@/components/shared/Field';
import { Modal } from '@/components/shared/Modal';

const repaymentSchema = (remainingMinor: number, currency: string, locale?: string) =>
  z.object({
    amount: amountField.refine((v) => parseMajorToMinor(v, currency) <= remainingMinor, {
      message: `Enter ${formatMoney(remainingMinor, currency, locale)} or less, the amount still to repay.`,
    }),
  });
type FormValues = z.infer<ReturnType<typeof repaymentSchema>>;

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
  const keyFor = useIdempotencyKey();
  const remaining = getLoanRemainingMinor(loan);
  const form = useForm<FormValues>({
    resolver: zodResolver(repaymentSchema(remaining, loan.currency, user?.locale)),
    defaultValues: { amount: minorToMajor(remaining, loan.currency).toFixed(2) },
  });

  const mutation = useMutation({
    mutationFn: (values: FormValues) =>
      apiClient.repayLoan(
        user!.id,
        loan.id,
        parseMajorToMinor(values.amount, loan.currency),
        keyFor(values),
      ),
    onSuccess: () => {
      refreshBudget(queryClient, user?.id, 'loans');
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
