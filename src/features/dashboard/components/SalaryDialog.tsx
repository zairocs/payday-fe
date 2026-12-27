import { Controller, useForm } from 'react-hook-form';
import { Label } from '@/components/ui/label';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { z } from 'zod';
import { BucketType, formatMoney, parseMajorToMinor, type Bucket } from '@/domain';
import { apiClient } from '@/lib/api/client';
import { refreshBudget } from '@/lib/api/refreshBudget';
import { useIdempotencyKey } from '@/lib/api/useIdempotencyKey';
import { amountField } from '@/lib/validation';
import { useAuthStore } from '@/store/authStore';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { MoneyField, SelectField } from '@/components/shared/Field';
import { Modal } from '@/components/shared/Modal';

const schema = z.object({
  amount: amountField,
  carryOver: z.boolean(),
  carryOverTo: z.string(),
});
type FormValues = z.infer<typeof schema>;

interface SalaryDialogProps {
  open: boolean;
  onClose: () => void;
  currentMonthLabel: string | null;
  /** Left to spend in the month being closed. */
  leftMinor: number;
  buckets: Bucket[];
}

export function SalaryDialog({ open, onClose, currentMonthLabel, ...rest }: SalaryDialogProps) {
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
      <SalaryForm onDone={onClose} currentMonthLabel={currentMonthLabel} {...rest} />
    </Modal>
  );
}

function SalaryForm({
  onDone,
  currentMonthLabel,
  leftMinor,
  buckets,
}: Omit<SalaryDialogProps, 'open' | 'onClose'> & { onDone: () => void }) {
  const user = useAuthStore((s) => s.user);
  const queryClient = useQueryClient();
  const keyFor = useIdempotencyKey();
  const currency = user?.currency ?? 'PKR';
  const locked = buckets.filter((b) => b.type === BucketType.LOCKED);
  const canCarryOver = leftMinor > 0 && locked.length > 0;
  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      amount: '',
      carryOver: false,
      carryOverTo: (locked.find((b) => /invest/i.test(b.name)) ?? locked[0])?.id ?? '',
    },
  });

  const mutation = useMutation({
    mutationFn: (values: FormValues) =>
      apiClient.startSalaryMonth(
        user!.id,
        {
          incomeMinor: parseMajorToMinor(values.amount, currency),
          carryOverTo: canCarryOver && values.carryOver ? values.carryOverTo : undefined,
        },
        keyFor(values),
      ),
    onSuccess: () => {
      refreshBudget(queryClient, user?.id);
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
      {canCarryOver && (
        <div className="rounded-md border p-4">
          <Label className="relative flex cursor-pointer items-start gap-3 text-sm">
            <Controller
              control={form.control}
              name="carryOver"
              render={({ field: { value, onChange, ...field } }) => (
                <Checkbox
                  checked={value}
                  onCheckedChange={(next) => onChange(next === true)}
                  {...field}
                />
              )}
            />
            <span className="min-w-0">
              <span className="block font-medium">
                Invest the {formatMoney(leftMinor, currency, user?.locale)} you have left
              </span>
              <span className="block text-muted-foreground">
                Unspent from {currentMonthLabel}. If you don’t add it, it stays out of the new
                month.
              </span>
            </span>
          </Label>
          {form.watch('carryOver') && (
            <div className="mt-4">
              <Controller
                control={form.control}
                name="carryOverTo"
                render={({ field }) => (
                  <SelectField
                    label="Add it to"
                    options={locked.map((b) => ({ value: b.id, label: b.name }))}
                    {...field}
                  />
                )}
              />
            </div>
          )}
        </div>
      )}
      <Button type="submit" fullWidth loading={mutation.isPending} loadingText="Starting…">
        Start budget month
      </Button>
    </form>
  );
}
