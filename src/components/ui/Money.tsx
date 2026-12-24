import { formatMoney, type CurrencyCode } from '@/domain';
import { MONEY_PARTS } from '@/lib/amount';
import { cn } from '@/lib/utils';

interface MoneyProps {
  amountMinor: number;
  currency: CurrencyCode;
  locale?: string;
  className?: string;
}

/** A standalone amount. The currency code is set smaller so the number reads first. */
export function Money({ amountMinor, currency, locale, className }: MoneyProps) {
  const text = formatMoney(amountMinor, currency, locale);
  const match = MONEY_PARTS.exec(text);
  if (!match) return <span className={cn('figure', className)}>{text}</span>;
  const [, sign, code, number] = match;
  return (
    <span className={cn('figure', className)}>
      <span className="mr-[0.25em] text-[max(0.5em,0.8125rem)] font-semibold tracking-normal text-muted-foreground">
        {code}
      </span>
      <span className="whitespace-nowrap">
        {sign}
        {number}
      </span>
    </span>
  );
}
