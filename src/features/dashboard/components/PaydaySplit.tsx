import * as Tooltip from '@radix-ui/react-tooltip';
import { Lock } from 'lucide-react';
import { formatMoney } from '@/domain';
import { roundPercent } from '@/lib/split';
import { cn } from '@/lib/utils';
import type { BucketSummary } from '@/features/dashboard/summary';

interface PaydaySplitProps {
  spend: BucketSummary[];
  locked: BucketSummary[];
  currency: string;
  locale: string;
}

function Segment({
  bucket,
  currency,
  locale,
}: {
  bucket: BucketSummary;
  currency: string;
  locale: string;
}) {
  const money = (minor: number) => formatMoney(minor, currency, locale);
  const leftPct = Math.min(
    100,
    Math.max(0, (bucket.remainingMinor / Math.max(1, bucket.allocatedMinor)) * 100),
  );
  const detail = bucket.locked
    ? `${money(bucket.allocatedMinor)} set aside`
    : `${money(bucket.remainingMinor)} left of ${money(bucket.allocatedMinor)}`;

  return (
    <Tooltip.Root>
      <Tooltip.Trigger asChild>
        <button
          type="button"
          aria-label={`${bucket.name}, ${roundPercent(bucket.percentage)}% of salary, ${detail}`}
          className={cn(
            'relative h-10 min-w-[6px] cursor-default overflow-hidden rounded-[4px] md:h-12 xl:h-16',
            bucket.locked ? 'bg-muted-foreground/45' : 'bg-primary/20',
          )}
          style={{ flex: `${bucket.allocatedMinor} 1 0` }}
        >
          {!bucket.locked && (
            <span
              className="absolute inset-y-0 left-0 bg-primary transition-[width] duration-500"
              style={{ width: `${leftPct}%` }}
            />
          )}
        </button>
      </Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content
          sideOffset={6}
          collisionPadding={12}
          className="z-50 rounded-lg border bg-popover px-3 py-2 text-sm shadow-raised"
        >
          <p className="font-semibold">
            {bucket.name}, {roundPercent(bucket.percentage)}%
          </p>
          <p className="money text-muted-foreground">{detail}</p>
        </Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}

function sum(buckets: BucketSummary[]): number {
  return buckets.reduce((total, b) => total + b.allocatedMinor, 0);
}

/**
 * The whole salary as one bar. Each block is a bucket, sized by its share.
 * Spend buckets drain as money goes out; locked buckets stay full.
 */
export function PaydaySplit({ spend, locked, currency, locale }: PaydaySplitProps) {
  const groups = [
    { key: 'spend', label: 'To spend', buckets: spend, total: sum(spend) },
    { key: 'locked', label: 'Locked', buckets: locked, total: sum(locked) },
  ].filter((group) => group.total > 0);

  return (
    <Tooltip.Provider delayDuration={100}>
      <div className="flex gap-3" role="group" aria-label="How this salary is split">
        {groups.map((group) => (
          <div key={group.key} className="min-w-0" style={{ flex: `${group.total} 1 0` }}>
            <div className="flex gap-[2px]">
              {group.buckets.map((bucket) => (
                <Segment key={bucket.id} bucket={bucket} currency={currency} locale={locale} />
              ))}
            </div>
            <p className="mt-2 text-sm">
              <span className="flex items-center gap-1 text-muted-foreground">
                {group.key === 'locked' && <Lock className="h-3.5 w-3.5" aria-hidden="true" />}
                {group.label}
              </span>
              <span className="money font-semibold">
                {formatMoney(group.total, currency, locale)}
              </span>
            </p>
          </div>
        ))}
      </div>
    </Tooltip.Provider>
  );
}
