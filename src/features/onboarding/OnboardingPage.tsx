import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { Scale } from 'lucide-react';
import { BucketType, SUGGESTED_BUCKET_TEMPLATE, parseMajorToMinor } from '@/domain';
import { apiClient } from '@/lib/api/client';
import { createIdempotencyKey } from '@/lib/api/types';
import { localMonthKey } from '@/lib/date';
import { localeOptions } from '@/lib/locales';
import { fillTo100, roundPercent } from '@/lib/split';
import { cn } from '@/lib/utils';
import { useAuthStore } from '@/store/authStore';
import { Logo } from '@/components/Logo';
import { Button } from '@/components/ui/Button';
import { FieldError, MoneyField, SelectField, TextField } from '@/components/ui/Field';
import { MonthField } from '@/components/ui/PickerField';
import { SplitBar } from '@/components/ui/SplitBar';
import {
  onboardingSchema,
  totalPercent,
  type OnboardingValues,
} from '@/features/onboarding/schema';

const CURRENCY = 'PKR';
const STEPS: ReadonlyArray<{
  title: string;
  description: string;
  fields: ReadonlyArray<keyof OnboardingValues>;
}> = [
  {
    title: 'Your salary',
    description: 'What reaches your account on payday, after tax.',
    fields: ['income', 'locale'],
  },
  {
    title: 'Your buckets',
    description:
      'Each salary is split like this. Spend buckets are for everyday money. Locked buckets are set aside first.',
    fields: ['buckets'],
  },
  {
    title: 'A cost you know is coming',
    description: 'Save for it a little each month. You can skip this and add one later.',
    fields: ['fundName', 'fundTarget', 'fundDue'],
  },
];

const TYPE_OPTIONS = [
  { value: BucketType.SPEND, label: 'Spend' },
  { value: BucketType.LOCKED, label: 'Locked' },
];

export function OnboardingPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const setUser = useAuthStore((s) => s.setUser);
  const [step, setStep] = useState(0);

  const form = useForm<OnboardingValues>({
    resolver: zodResolver(onboardingSchema),
    defaultValues: {
      income: '',
      locale: user?.locale ?? 'en-US',
      buckets: SUGGESTED_BUCKET_TEMPLATE.map((b) => ({ ...b, percentage: String(b.percentage) })),
      fundName: '',
      fundTarget: '',
      fundDue: localMonthKey(new Date(), 6),
    },
  });
  const { errors, isSubmitting, dirtyFields } = form.formState;
  const buckets = form.watch('buckets');
  const total = Math.round(totalPercent(buckets) * 100) / 100;
  const current = STEPS[step]!;
  const isLast = step === STEPS.length - 1;

  function fill() {
    const edited = dirtyFields.buckets;
    const percents = fillTo100(
      buckets.map((b, i) => ({
        percent: Number(b.percentage) || 0,
        locked: b.type === BucketType.LOCKED,
        edited: Boolean(edited?.[i]?.percentage),
      })),
    );
    percents.forEach((percent, i) =>
      form.setValue(`buckets.${i}.percentage`, String(roundPercent(percent))),
    );
    form.clearErrors('buckets');
  }

  function goTo(next: number) {
    setStep(next);
    window.scrollTo(0, 0);
  }

  async function finish(values: OnboardingValues) {
    if (!user) return;
    try {
      const savedBuckets = await apiClient.updateBuckets(
        user.id,
        values.buckets.map((b) => ({ ...b, percentage: Number(b.percentage) })),
      );
      const incomeMinor = parseMajorToMinor(values.income || '0', CURRENCY);
      if (incomeMinor > 0) {
        await apiClient.startSalaryMonth(
          user.id,
          { incomeMinor, label: 'First Payday' },
          createIdempotencyKey(),
        );
      }
      const fundBucket = savedBuckets.find((b) => b.isDefaultSinking) ?? savedBuckets[0];
      if (values.fundName && fundBucket) {
        await apiClient.createSinkingFund(user.id, {
          name: values.fundName,
          targetMinor: parseMajorToMinor(values.fundTarget, CURRENCY),
          savedMinor: 0,
          dueMonth: values.fundDue,
          bucketId: fundBucket.id,
        });
      }
      const updated = await apiClient.updateProfile(user.id, {
        currency: CURRENCY,
        locale: values.locale,
        onboardingCompleted: true,
      });
      queryClient.invalidateQueries();
      setUser(updated);
      toast.success('Setup finished');
      navigate('/');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Setup wasn’t saved. Try again.');
    }
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (isLast) return form.handleSubmit(finish)();
    if (await form.trigger([...current.fields], { shouldFocus: true })) goTo(step + 1);
  }

  const bucketsError = errors.buckets?.root?.message ?? errors.buckets?.message;

  return (
    <div className="min-h-screen">
      <header className="flex h-16 items-center px-4 md:px-6">
        <Logo />
      </header>
      <main className="mx-auto w-full max-w-2xl px-4 pb-12 pt-2 md:pt-8">
        <div className="mb-6 flex gap-2" aria-hidden="true">
          {STEPS.map((s, i) => (
            <span
              key={s.title}
              className={cn(
                'h-1.5 flex-1 rounded-full',
                i <= step ? 'bg-primary' : 'bg-primary/15',
              )}
            />
          ))}
        </div>
        <p className="text-sm text-muted-foreground" aria-live="polite">
          Step {step + 1} of {STEPS.length}
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight">{current.title}</h1>
        <p className="mt-1 text-muted-foreground">{current.description}</p>

        <form
          noValidate
          onSubmit={onSubmit}
          className="mt-6 rounded-xl border bg-card p-4 text-card-foreground md:p-6"
        >
          {step === 0 && (
            <div className="space-y-5">
              <MoneyField
                label="Monthly salary"
                optional
                currency={CURRENCY}
                autoFocus
                hint="Leave it blank to start on your next payday."
                error={errors.income?.message}
                {...form.register('income')}
              />
              <Controller
                control={form.control}
                name="locale"
                render={({ field }) => (
                  <SelectField
                    label="Region"
                    hint="Sets how amounts and dates look."
                    options={localeOptions(user?.locale)}
                    {...field}
                  />
                )}
              />
            </div>
          )}

          {step === 1 && (
            <div>
              <SplitBar
                parts={buckets.map((b) => ({
                  percent: Number(b.percentage) || 0,
                  locked: b.type === BucketType.LOCKED,
                }))}
              />
              <div className="mt-3 flex min-h-9 items-center justify-between text-sm">
                <span className="text-muted-foreground">Total must be 100%</span>
                <span className="flex items-center gap-3">
                  {total !== 100 && (
                    <Button variant="soft" size="sm" icon={Scale} onClick={fill}>
                      Fill to 100%
                    </Button>
                  )}
                  <span className="money text-base font-semibold" aria-live="polite">
                    {total}%
                  </span>
                </span>
              </div>
              <ul className="mt-4 divide-y border-t">
                {buckets.map((_, i) => {
                  const rowErrors = errors.buckets?.[i];
                  return (
                    <li
                      key={i}
                      className="grid grid-cols-2 gap-3 py-4 sm:grid-cols-[1fr_7rem_8rem]"
                    >
                      <div className="col-span-2 sm:col-span-1">
                        <TextField
                          label="Bucket"
                          error={rowErrors?.name?.message}
                          {...form.register(`buckets.${i}.name`)}
                        />
                      </div>
                      <TextField
                        label="Share, %"
                        inputMode="decimal"
                        className="money"
                        error={rowErrors?.percentage?.message}
                        {...form.register(`buckets.${i}.percentage`)}
                      />
                      <Controller
                        control={form.control}
                        name={`buckets.${i}.type`}
                        render={({ field }) => (
                          <SelectField label="Type" options={TYPE_OPTIONS} {...field} />
                        )}
                      />
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-5">
              <TextField
                label="What are you saving for?"
                optional
                placeholder="Car insurance"
                autoFocus
                error={errors.fundName?.message}
                {...form.register('fundName')}
              />
              <MoneyField
                label="Target"
                optional
                currency={CURRENCY}
                error={errors.fundTarget?.message}
                {...form.register('fundTarget')}
              />
              <Controller
                control={form.control}
                name="fundDue"
                render={({ field }) => (
                  <MonthField
                    locale={form.watch('locale')}
                    label="Due month"
                    min={localMonthKey()}
                    error={errors.fundDue?.message}
                    {...field}
                  />
                )}
              />
            </div>
          )}

          {step === 1 && bucketsError && (
            <div role="alert">
              <FieldError id="buckets-error">
                {bucketsError}
                {total !== 100 && ` They add up to ${total}% now.`}
              </FieldError>
            </div>
          )}

          <div className="mt-6 flex justify-between gap-3 border-t pt-5">
            {step > 0 ? (
              <Button variant="secondary" onClick={() => goTo(step - 1)}>
                Back
              </Button>
            ) : (
              <span />
            )}
            <Button type="submit" disabled={isSubmitting}>
              {isLast ? (isSubmitting ? 'Finishing…' : 'Finish setup') : 'Next'}
            </Button>
          </div>
        </form>
      </main>
    </div>
  );
}
