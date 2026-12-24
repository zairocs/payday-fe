import { describe, expect, it } from 'vitest';
import { amountField } from '@/lib/validation';

const firstError = (value: string) => amountField.safeParse(value).error?.issues[0]?.message;

describe('amountField', () => {
  it.each(['1', '1500', '1,500', '1500.5', '1,500.50', ' 20 ', '.5'])('accepts %j', (value) => {
    expect(firstError(value)).toBeUndefined();
  });

  it.each([
    ['', 'Enter an amount.'],
    ['   ', 'Enter an amount.'],
    ['abc', 'Use numbers only, like 1,500 or 1500.50.'],
    ['1e5', 'Use numbers only, like 1,500 or 1500.50.'],
    ['-5', 'Use numbers only, like 1,500 or 1500.50.'],
    ['.', 'Use numbers only, like 1,500 or 1500.50.'],
    ['1.234', 'Use at most two decimal places.'],
    ['0', 'Enter an amount above zero.'],
    ['0.00', 'Enter an amount above zero.'],
    ['1000000001', 'Enter an amount below 1 billion.'],
  ])('rejects %j', (value, message) => {
    expect(firstError(value)).toBe(message);
  });
});
