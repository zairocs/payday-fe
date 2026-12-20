import { CurrencyCode } from './types';

const ZERO_DECIMAL_CURRENCIES = new Set([
  'JPY',
  'KRW',
  'VND',
  'CLP',
  'ISK',
  'UGX',
  'RWF',
]);

export function getMinorUnitFactor(currency: CurrencyCode): number {
  return ZERO_DECIMAL_CURRENCIES.has(currency.toUpperCase()) ? 1 : 100;
}

export function formatMoney(
  amountMinor: number,
  currency: CurrencyCode,
  locale = 'en-US',
): string {
  const factor = getMinorUnitFactor(currency);
  const major = amountMinor / factor;
  try {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency: currency.toUpperCase(),
      minimumFractionDigits: factor === 1 ? 0 : 2,
      maximumFractionDigits: factor === 1 ? 0 : 2,
    }).format(major);
  } catch {
    return `${currency.toUpperCase()} ${major.toFixed(factor === 1 ? 0 : 2)}`;
  }
}

export function parseMajorToMinor(majorValue: number | string, currency: CurrencyCode): number {
  const num = typeof majorValue === 'string' ? Number(majorValue.replace(/,/g, '')) : majorValue;
  if (!Number.isFinite(num)) {
    return 0;
  }
  return Math.round(num * getMinorUnitFactor(currency));
}

export function minorToMajor(amountMinor: number, currency: CurrencyCode): number {
  return amountMinor / getMinorUnitFactor(currency);
}

/**
 * Allocates totalMinor across items with percentages summing to 100,
 * distributing rounding remainder to the largest fractional parts so
 * the sum of allocatedMinor equals totalMinor exactly.
 */
export function allocateByPercentage(
  totalMinor: number,
  percentages: number[],
): number[] {
  if (percentages.length === 0) return [];
  const raw = percentages.map((pct, index) => {
    const exact = (totalMinor * pct) / 100;
    const floored = Math.floor(exact);
    return { index, floored, remainder: exact - floored };
  });

  const allocatedSum = raw.reduce((acc, item) => acc + item.floored, 0);
  let remaining = Math.round(totalMinor) - allocatedSum;

  const sortedByRemainder = [...raw].sort((a, b) => b.remainder - a.remainder);
  let i = 0;
  while (remaining > 0 && sortedByRemainder.length > 0) {
    const target = sortedByRemainder[i % sortedByRemainder.length];
    if (target) {
      target.floored += 1;
      remaining -= 1;
    }
    i += 1;
  }

  return raw.sort((a, b) => a.index - b.index).map((r) => r.floored);
}
