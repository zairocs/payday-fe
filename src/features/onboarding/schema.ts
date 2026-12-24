import { z } from 'zod';
import { BucketType } from '@/domain';
import { futureMonthField, optionalAmountField } from '@/lib/validation';

export const onboardingSchema = z
  .object({
    income: optionalAmountField,
    locale: z.string().min(1),
    buckets: z
      .array(
        z.object({
          name: z.string().trim().min(1, 'Enter a name.').max(40, 'Keep it under 40 characters.'),
          percentage: z
            .string()
            .trim()
            .regex(/^\d{1,3}(\.\d{1,2})?$/, 'Enter a number from 0 to 100.')
            .refine((v) => !(Number(v) > 100), 'Enter a number from 0 to 100.'),
          type: z.nativeEnum(BucketType),
          color: z.string(),
          isDefaultSinking: z.boolean().optional(),
        }),
      )
      .refine((buckets) => Math.round(totalPercent(buckets) * 100) === 10_000, {
        message: 'Percentages must add up to 100%.',
      })
      .refine((buckets) => buckets.some((b) => b.type === BucketType.SPEND), {
        message: 'Keep at least one spend bucket, or nothing will be safe to spend.',
      }),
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

export function totalPercent(buckets: Array<{ percentage: string }>): number {
  return buckets.reduce((sum, b) => sum + (Number(b.percentage) || 0), 0);
}
