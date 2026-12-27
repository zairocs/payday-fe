import { z } from 'zod';
import { bucketRowsField } from '@/lib/buckets';
import { futureMonthField, optionalAmountField } from '@/lib/validation';

export const onboardingSchema = z
  .object({
    income: optionalAmountField,
    locale: z.string().min(1),
    buckets: bucketRowsField,
    fundName: z.string().trim().max(60, 'Keep the name under 60 characters.'),
    fundTarget: optionalAmountField,
    fundDue: futureMonthField,
  })
  .superRefine((v, ctx) => {
    // The first fund is optional, but half of one isn't useful.
    if (v.fundName && !v.fundTarget) {
      ctx.addIssue({ code: 'custom', path: ['fundTarget'], message: 'Enter a target amount.' });
    }
    if (!v.fundName && v.fundTarget) {
      ctx.addIssue({
        code: 'custom',
        path: ['fundName'],
        message: 'Enter what you’re saving for.',
      });
    }
  });

export type OnboardingValues = z.infer<typeof onboardingSchema>;
