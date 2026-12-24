import { z } from 'zod';
import { localMonthKey } from '@/lib/date';

const MAX_AMOUNT = 1_000_000_000;

/** An amount as typed: digits with optional comma grouping and up to two decimals. */
export const amountField = z
  .string()
  .trim()
  .min(1, 'Enter an amount.')
  .refine((v) => /^[\d,]*\.?\d*$/.test(v) && /\d/.test(v), {
    message: 'Use numbers only, like 1,500 or 1500.50.',
  })
  .refine((v) => !/\.\d{3,}$/.test(v), { message: 'Use at most two decimal places.' })
  .refine((v) => !(toNumber(v) <= 0), { message: 'Enter an amount above zero.' })
  .refine((v) => !(toNumber(v) > MAX_AMOUNT), { message: 'Enter an amount below 1 billion.' });

/** An optional amount: blank is allowed and means zero. */
export const optionalAmountField = z.literal('').or(amountField);

/** A whole number typed as text, within a range. */
export function wholeNumberField(rule: { min: number; max: number; empty: string; range: string }) {
  return z
    .string()
    .trim()
    .min(1, rule.empty)
    .refine(
      (v) => v === '' || (/^\d+$/.test(v) && Number(v) >= rule.min && Number(v) <= rule.max),
      {
        message: rule.range,
      },
    );
}

/** A YYYY-MM month that hasn't passed. */
export const futureMonthField = z
  .string()
  .regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Choose a month, like 2027-06.')
  .refine((v) => v >= localMonthKey(), { message: 'Choose this month or later.' });

function toNumber(value: string): number {
  return Number(value.replace(/,/g, ''));
}

export const bucketField = z.string().min(1, 'Choose a bucket.');

export const nameField = z
  .string()
  .trim()
  .min(1, 'Enter your name.')
  .min(2, 'Use at least 2 characters.')
  .max(60, 'Keep your name under 60 characters.');

/** Someone else's name, when an admin enters it. */
export const personNameField = z
  .string()
  .trim()
  .min(1, 'Enter the person’s name.')
  .min(2, 'Use at least 2 characters.')
  .max(60, 'Keep the name under 60 characters.');

export const emailField = z
  .string()
  .trim()
  .min(1, 'Enter your email.')
  .email('Enter a full email address, like name@example.com.');

export const newPasswordField = z
  .string()
  .min(1, 'Enter a password.')
  .min(8, 'Use at least 8 characters.');
