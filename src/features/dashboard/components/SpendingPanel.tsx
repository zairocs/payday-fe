import { Link } from 'react-router-dom';
import { DailyChart } from '@/components/charts/DailyChart';
import { Meter } from '@/components/shared/Meter';
import { Panel } from '@/components/shared/Panel';
import { cn } from '@/lib/utils';
import type { BucketSummary } from '@/features/dashboard/summary';

interface SpendingPanelProps {
  days: Array<{ day: string; amountMinor: number }>;
  buckets: BucketSummary[];
  currency: string;
  locale: string;
  className?: string;
}

export function SpendingPanel({ days, buckets, currency, locale, className }: SpendingPanelProps) {
  const spent = buckets.filter((b) => b.spentMinor > 0).sort((a, b) => b.spentMinor - a.spentMinor);
  const total = spent.reduce((sum, b) => sum + b.spentMinor, 0);

  return (
    <Panel
      className={className}
      title="Daily spending"
      description="Since payday"
      action={
        <Link
          to="/reports"
          className="text-sm font-semibold text-accent-foreground hover:underline"
        >
          Reports
        </Link>
      }
    >
      <div className={cn('grid gap-6 px-4 pb-5 md:px-5', total > 0 && 'lg:grid-cols-[1fr_15rem]')}>
        {!days.some((d) => d.amountMinor > 0) ? (
          <p className="py-14 text-center text-sm text-muted-foreground">
            Nothing spent yet this month. Expenses you add will show here by day.
          </p>
        ) : (
          <div className="h-52 min-w-0">
            <DailyChart days={days} currency={currency} locale={locale} />
          </div>
        )}

        {total > 0 && (
          <div className="border-t pt-4 lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0">
            <h3 className="text-sm font-semibold">Where it went</h3>
            <ul className="mt-3 space-y-3 text-sm">
              {spent.map((b) => {
                const share = (b.spentMinor / total) * 100;
                return (
                  <li key={b.id}>
                    <div className="mb-1.5 flex justify-between gap-4">
                      <span className="truncate">{b.name}</span>
                      <span className="money font-semibold">{Math.round(share)}%</span>
                    </div>
                    <Meter percent={share} label={`${b.name}: share of spending`} />
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </div>
    </Panel>
  );
}
