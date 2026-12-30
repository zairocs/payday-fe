import { z } from 'zod';
import { BucketType, SUGGESTED_BUCKET_TEMPLATE } from '@/domain';

const bucketRow = z.object({
  bucketId: z.string(),
  name: z.string().trim().min(1, 'Enter a name.').max(40, 'Keep it under 40 characters.'),
  percentage: z
    .string()
    .trim()
    .regex(/^\d+(\.\d+)?$/, 'Enter a number from 0 to 100.')
    .refine((v) => !/\.\d{3,}$/.test(v), 'Use at most two decimal places.')
    .refine((v) => !(Number(v) > 100), 'Enter a number from 0 to 100.'),
  type: z.nativeEnum(BucketType),
  color: z.string(),
  isDefaultSinking: z.boolean().optional(),
});
export type BucketRow = z.infer<typeof bucketRow>;

/** The bucket list as edited in setup and settings. */
export const bucketRowsField = z
  .array(bucketRow)
  .refine((buckets) => Math.round(totalPercent(buckets) * 100) === 10_000, {
    message: 'Percentages must add up to 100%.',
  })
  .refine((buckets) => buckets.some((b) => b.type === BucketType.SPEND), {
    message: 'Keep at least one spend bucket, or nothing will be safe to spend.',
  })
  .refine((buckets) => new Set(buckets.map((b) => b.name.toLowerCase())).size === buckets.length, {
    message: 'Give each bucket a different name.',
  });

export function totalPercent(buckets: Array<{ percentage: string }>): number {
  return buckets.reduce((sum, b) => sum + (Number(b.percentage) || 0), 0);
}

export function newBucketRow(position: number): BucketRow {
  return {
    bucketId: crypto.randomUUID(),
    name: '',
    percentage: '0',
    type: BucketType.SPEND,
    color: SUGGESTED_BUCKET_TEMPLATE[position % SUGGESTED_BUCKET_TEMPLATE.length]!.color,
  };
}

export function suggestedBucketRows(): BucketRow[] {
  return SUGGESTED_BUCKET_TEMPLATE.map((b) => ({
    ...b,
    bucketId: crypto.randomUUID(),
    percentage: String(b.percentage),
  }));
}
