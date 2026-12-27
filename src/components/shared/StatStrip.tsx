import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';

interface StatStripProps {
  label: string;
  stats: Array<{ label: string; value: React.ReactNode }>;
}

/** Three figures stack as label-and-value rows on phones; four sit two by two. */
const COLUMNS: Record<number, string> = { 3: 'sm:grid-cols-3', 4: 'grid-cols-2 lg:grid-cols-4' };

/** Related summary figures in one card, separated by hairlines (the gap shows the border colour). */
export function StatStrip({ label, stats }: StatStripProps) {
  const rows = stats.length === 3;
  return (
    <Card className="overflow-hidden">
      <dl aria-label={label} className={cn('grid gap-px bg-border', COLUMNS[stats.length])}>
        {stats.map((stat) => (
          <div
            key={stat.label}
            className={cn(
              'min-w-0 bg-card px-4 py-3.5 sm:px-5 sm:py-4',
              rows && 'flex items-baseline justify-between gap-4 sm:block',
            )}
          >
            <dt className="text-sm text-muted-foreground">{stat.label}</dt>
            <dd
              className={cn(
                'text-lg sm:mt-0.5 sm:text-xl',
                rows ? 'text-right sm:text-left' : 'mt-0.5',
              )}
            >
              {stat.value}
            </dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}
