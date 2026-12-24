import { formatMoney, type CurrencyCode } from '@/domain';

/** Splits formatted money into sign, currency code and number. */
export const MONEY_PARTS = /^(-?)([^\d-]+?)\s*(\d.*)$/;

/** The number without its currency code, for tables that name the currency once. */
export function amountOnly(amountMinor: number, currency: CurrencyCode, locale?: string): string {
  return formatMoney(amountMinor, currency, locale).replace(MONEY_PARTS, '$1$3');
}
