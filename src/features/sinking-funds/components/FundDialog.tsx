import { useMemo } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { z } from 'zod';
import {
  calculateSinkingFundMonthlyNeedMinor,
  formatMoney,
  getFundReadyMonth,
  getMonthsUntil,
  minorToMajor,
  parseMajorToMinor,
  type Bucket,
  type SinkingFund,
} from '@/domain';
import { apiClient } from '@/lib/api/client';
import { reload } from '@/lib/api/reload';
import { formatMonth, formatMonths, localMonthKey } from '@/lib/date';
import { amountField, futureMonthField, optionalAmountField } from '@/lib/validation';
import { useAuthStore } from '@/store/authStore';
import { Button } from '@/components/ui/button';
import { Segmented } from '@/components/shared/ChoiceGroup';
import { MoneyField, TextField } from '@/components/shared/Field';
import { Modal } from '@/components/shared/Modal';
import { MonthField } from '@/components/shared/PickerField';

const amountOf = (value: string) => Number(value.replace(/,/g, '') || 0);

const MAX_PLAN_MONTHS = 50 * 12;
const PLANS = [
  { value: 'AMOUNT', label: 'I’ll add a set amount' },
  { value: 'DATE', label: 'I need it by a date' },
] as const;
const EVERY = [
  { value: '12', label: 'Every year' },
  { value: '1', label: 'Every month' },
] as const;

const fields = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Enter what you’re saving for.')
    .max(60, 'Keep the name under 60 characters.'),
  target: amountField,
  saved: optionalAmountField,
  every: z.enum(['12', '1']),
});
// Only the chosen way of planning is checked; the other one's field is hidden.
const schemaFor = (fund: SinkingFund | null) =>
  z
    .discriminatedUnion('plan', [
      fields.extend({
        plan: z.literal('AMOUNT'),
        contribution: amountField,
        dueMonth: z.string(),
      }),
      fields.extend({
        plan: z.literal('DATE'),
        contribution: z.string(),
        // An overdue fund can keep its month.
        dueMonth: fund?.dueMonth ? z.literal(fund.dueMonth).or(futureMonthField) : futureMonthField,
      }),
    ])
    .refine((v) => amountOf(v.saved) <= amountOf(v.target), {
      path: ['saved'],
      message: 'This is more than the price.',
    })
    .refine((v) => v.plan === 'DATE' || paymentsOf(v) * Number(v.every) <= MAX_PLAN_MONTHS, {
      path: ['contribution'],
      message: 'This would take more than 50 years. Enter a larger amount.',
    });

const paymentsOf = (v: { target: string; saved: string; contribution: string }) =>
  Math.ceil((amountOf(v.target) - amountOf(v.saved)) / amountOf(v.contribution));

/** The part of the request that says how the fund is planned. */
function planOf(v: FormValues, currency: string) {
  return v.plan === 'DATE'
    ? { dueMonth: v.dueMonth }
    : {
        contributionMinor: parseMajorToMinor(v.contribution, currency),
        everyMonths: v.every === '12' ? (12 as const) : (1 as const),
      };
}
type FormValues = z.infer<ReturnType<typeof schemaFor>>;

interface FundDialogProps {
  open: boolean;
  onClose: () => void;
  /** The fund being edited, or null for a new one. */
  fund: SinkingFund | null;
  buckets: Bucket[];
  currency: string;
}

export function FundDialog({ open, onClose, ...rest }: FundDialogProps) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={rest.fund ? 'Edit sinking fund' : 'New sinking fund'}
    >
      <FundForm onDone={onClose} {...rest} />
    </Modal>
  );
}

function FundForm({
  onDone,
  fund,
  buckets,
  currency,
}: Omit<FundDialogProps, 'open' | 'onClose'> & { onDone: () => void }) {
  const user = useAuthStore((s) => s.user);
  const queryClient = useQueryClient();
  const schema = useMemo(() => schemaFor(fund), [fund]);
  const typed = (minor?: number | null) => (minor ? minorToMajor(minor, currency).toFixed(2) : '');
  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: fund?.name ?? '',
      target: typed(fund?.targetMinor),
      saved: typed(fund?.savedMinor),
      plan: fund?.dueMonth ? 'DATE' : 'AMOUNT',
      every: fund?.everyMonths === 1 ? '1' : '12',
      contribution: typed(fund?.contributionMinor),
      dueMonth: fund?.dueMonth ?? localMonthKey(new Date(), 6),
    },
  });
  const { errors } = form.formState;
  const values = form.watch();
  const byAmount = values.plan === 'AMOUNT';
  const valid = schema.safeParse({ ...values, name: 'preview' }).success;
  const preview = valid && {
    dueMonth: null,
    contributedMonthKey: fund?.contributedMonthKey,
    contributedMinor: fund?.contributedMinor,
    ...planOf(values, currency),
    targetMinor: parseMajorToMinor(values.target, currency),
    savedMinor: parseMajorToMinor(values.saved || '0', currency),
  };

  function readyText(plan: Parameters<typeof getFundReadyMonth>[0]) {
    const ready = getFundReadyMonth(plan);
    const months = getMonthsUntil(ready);
    const payments = paymentsOf(values);
    if (months === 0) return 'You can buy it this month.';
    const kind = values.every === '12' ? 'yearly' : 'monthly';
    return `You can buy it in ${formatMonth(ready, user?.locale)}, ${formatMonths(months)} from now. That’s ${payments} ${kind} payments${fund ? '' : ', starting this month'}.`;
  }

  const mutation = useMutation({
    mutationFn: (v: FormValues) => {
      const savedMinor = parseMajorToMinor(v.saved || '0', currency);
      const input = {
        name: v.name,
        targetMinor: parseMajorToMinor(v.target, currency),
        // Left out when unchanged, so an amount added meanwhile isn't undone.
        ...(savedMinor !== fund?.savedMinor && { savedMinor }),
        ...planOf(v, currency),
      };
      if (fund) {
        return apiClient.updateSinkingFund(fund.id, { ...input, bucketId: fund.bucketId });
      }
      const bucketId = (buckets.find((b) => b.isDefaultSinking) ?? buckets[0])?.id ?? '';
      return apiClient.createSinkingFund({ ...input, bucketId });
    },
    onSuccess: () => {
      reload(queryClient, ['sinkingFunds', user?.id]);
      toast.success('Sinking fund saved');
      onDone();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  return (
    <form noValidate onSubmit={form.handleSubmit((v) => mutation.mutate(v))} className="space-y-5">
      <TextField
        label="What are you saving for?"
        placeholder="Laptop"
        autoFocus
        error={errors.name?.message}
        {...form.register('name')}
      />
      <MoneyField
        label="Price or amount needed"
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
      <Segmented
        label="How do you want to save?"
        options={PLANS}
        value={values.plan}
        onChange={(plan) => form.setValue('plan', plan)}
      />
      {byAmount ? (
        <>
          <MoneyField
            label="Amount to add each time"
            currency={currency}
            error={errors.contribution?.message}
            {...form.register('contribution')}
          />
          <Segmented
            label="How often"
            options={EVERY}
            value={values.every}
            onChange={(every) =>
              form.setValue('every', every, { shouldValidate: form.formState.isSubmitted })
            }
          />
          <p role="status" className="text-sm font-medium empty:hidden">
            {preview && readyText(preview)}
          </p>
        </>
      ) : (
        <Controller
          control={form.control}
          name="dueMonth"
          render={({ field }) => (
            <MonthField
              locale={user?.locale}
              label="Due month"
              min={localMonthKey()}
              hint={
                preview
                  ? `Set aside ${formatMoney(calculateSinkingFundMonthlyNeedMinor(preview), currency, user?.locale)} each month to get there.`
                  : undefined
              }
              error={errors.dueMonth?.message}
              {...field}
            />
          )}
        />
      )}
      <Button type="submit" fullWidth loading={mutation.isPending} loadingText="Saving…">
        Save sinking fund
      </Button>
    </form>
  );
}
