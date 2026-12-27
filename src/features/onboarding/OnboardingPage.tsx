import { useRef, useState } from 'react';
import { Controller, FormProvider, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { parseMajorToMinor } from '@/domain';
import { apiClient, deviceTimezone } from '@/lib/api/client';
import { useIdempotencyKey } from '@/lib/api/useIdempotencyKey';
import { suggestedBucketRows } from '@/lib/buckets';
import { localMonthKey } from '@/lib/date';
import { localeOptions } from '@/lib/locales';
import { cn } from '@/lib/utils';
import { useAuthStore } from '@/store/authStore';
import { BucketFields } from '@/components/BucketFields';
import { Logo } from '@/components/Logo';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { MoneyField, SelectField, TextField } from '@/components/shared/Field';
import { MonthField } from '@/components/shared/PickerField';
import { onboardingSchema, type OnboardingValues } from '@/features/onboarding/schema';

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

export function OnboardingPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const setUser = useAuthStore((s) => s.setUser);
  const logout = useAuthStore((s) => s.logout);
  const [step, setStep] = useState(0);
  const [signingOut, setSigningOut] = useState(false);
  const keyFor = useIdempotencyKey();
  const fundSaved = useRef(false);

  const form = useForm<OnboardingValues>({
    resolver: zodResolver(onboardingSchema),
    defaultValues: {
      income: '',
      locale: user?.locale ?? 'en-US',
      buckets: suggestedBucketRows(),
      fundName: '',
      fundTarget: '',
      fundDue: localMonthKey(new Date(), 6),
    },
  });
  const { errors, isSubmitting } = form.formState;
  const current = STEPS[step]!;
  const isLast = step === STEPS.length - 1;

  function goTo(next: number) {
    setStep(next);
    window.scrollTo(0, 0);
  }

  async function finish(values: OnboardingValues) {
    if (!user) return;
    try {
      // Keeps the account's own buckets where names match, so trying again after an error is safe.
      const ids = new Map((await apiClient.getBuckets()).map((b) => [b.name.toLowerCase(), b.id]));
      const savedBuckets = await apiClient.updateBuckets(
        values.buckets.map((b) => ({
          ...b,
          id: ids.get(b.name.toLowerCase()) ?? b.bucketId,
          percentage: Number(b.percentage),
        })),
      );
      const incomeMinor = parseMajorToMinor(values.income || '0', CURRENCY);
      if (incomeMinor > 0) {
        await apiClient.startSalaryMonth(
          { incomeMinor, label: 'First Payday' },
          keyFor(incomeMinor),
        );
      }
      const fundBucket = savedBuckets.find((b) => b.isDefaultSinking) ?? savedBuckets[0];
      if (values.fundName && fundBucket && !fundSaved.current) {
        await apiClient.createSinkingFund({
          name: values.fundName,
          targetMinor: parseMajorToMinor(values.fundTarget, CURRENCY),
          savedMinor: 0,
          dueMonth: values.fundDue,
          bucketId: fundBucket.id,
        });
        fundSaved.current = true;
      }
      const updated = await apiClient.updateProfile({
        currency: CURRENCY,
        locale: values.locale,
        timezone: deviceTimezone(),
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

  async function signOut() {
    setSigningOut(true);
    try {
      await apiClient.logout();
      logout();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'You weren’t signed out. Try again.');
      setSigningOut(false);
    }
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (isLast) return form.handleSubmit(finish)();
    if (await form.trigger([...current.fields], { shouldFocus: true })) goTo(step + 1);
  }

  return (
    <div className="min-h-screen">
      <header className="flex h-16 items-center justify-between px-4 md:px-6">
        <Logo />
        <Button
          variant="ghost"
          size="sm"
          loading={signingOut}
          loadingText="Signing out…"
          onClick={signOut}
        >
          Sign out
        </Button>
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

        <Card className="mt-6">
          <form noValidate onSubmit={onSubmit} className="p-4 md:p-6">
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
              <FormProvider {...form}>
                <BucketFields />
              </FormProvider>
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

            <div className="mt-6 flex justify-between gap-3 border-t pt-5">
              {step > 0 ? (
                <Button variant="outline" onClick={() => goTo(step - 1)}>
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
        </Card>
      </main>
    </div>
  );
}
