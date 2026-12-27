import { describe, expect, it } from 'vitest';
import { suggestedBucketRows } from '@/lib/buckets';
import { localMonthKey } from '@/lib/date';
import { onboardingSchema, type OnboardingValues } from '@/features/onboarding/schema';

const valid: OnboardingValues = {
  income: '150,000',
  locale: 'en-PK',
  buckets: suggestedBucketRows(),
  fundName: '',
  fundTarget: '',
  fundDue: localMonthKey(new Date(), 6),
};
const messages = (change: Partial<OnboardingValues>) => {
  const result = onboardingSchema.safeParse({ ...valid, ...change });
  return result.success ? [] : result.error.issues.map((i) => i.message);
};

describe('onboardingSchema', () => {
  it('accepts the suggested buckets, a blank salary and no fund', () => {
    expect(messages({ income: '' })).toEqual([]);
  });

  it('needs percentages that add up to 100', () => {
    const buckets = valid.buckets.map((b, i) => (i === 0 ? { ...b, percentage: '31' } : b));
    expect(messages({ buckets })).toEqual(['Percentages must add up to 100%.']);
  });

  it('needs at least one spend bucket', () => {
    const buckets = valid.buckets.map((b) => ({ ...b, type: 'LOCKED' as const }));
    expect(messages({ buckets })[0]).toMatch(/at least one spend bucket/);
  });

  it('needs a different name for each bucket', () => {
    const buckets = valid.buckets.map((b, i) => (i === 0 ? { ...b, name: 'fun' } : b));
    expect(messages({ buckets })).toEqual(['Give each bucket a different name.']);
  });

  it('needs both a name and a target for the first fund', () => {
    expect(messages({ fundName: 'Eid' })).toEqual(['Enter a target amount.']);
    expect(messages({ fundTarget: '500' })).toEqual(['Enter what you’re saving for.']);
  });
});
