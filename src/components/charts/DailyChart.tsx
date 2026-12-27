import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from 'recharts';
import { ChartContainer, ChartTooltip, type ChartConfig } from '@/components/ui/chart';
import { formatMoney, minorToMajor } from '@/domain';
import { formatDate } from '@/lib/date';

const CONFIG = {
  amount: { label: 'Spent', color: 'hsl(var(--primary))' },
} satisfies ChartConfig;

interface DailyChartProps {
  days: Array<{ day: string; amountMinor: number }>;
  currency: string;
  locale: string;
  /** Set to month when each bar is a whole month. */
  unit?: 'day' | 'month';
}

/** Spend per day or month as bars. Fills its parent's height. */
export function DailyChart({ days, currency, locale, unit = 'day' }: DailyChartProps) {
  const data = days.map((d) => ({ ...d, amount: minorToMajor(d.amountMinor, currency) }));
  const shortDate = (day: string) =>
    formatDate(
      day,
      locale,
      unit === 'month' ? { month: 'short', year: 'numeric' } : { day: 'numeric', month: 'short' },
    );
  return (
    <ChartContainer config={CONFIG} className="aspect-auto h-full w-full">
      <BarChart data={data} margin={{ top: 8, right: 0, bottom: 0, left: 0 }}>
        <CartesianGrid vertical={false} stroke="hsl(var(--border))" />
        <XAxis
          dataKey="day"
          tickFormatter={(day: string) => shortDate(day)}
          tick={{ fontSize: 12, fill: 'hsl(var(--muted-foreground))' }}
          axisLine={{ stroke: 'hsl(var(--border))' }}
          tickLine={false}
          minTickGap={28}
        />
        <YAxis
          width={44}
          tickFormatter={(v: number) =>
            v.toLocaleString(locale, { notation: v >= 10_000 ? 'compact' : 'standard' })
          }
          tick={{ fontSize: 12, fill: 'hsl(var(--muted-foreground))' }}
          axisLine={false}
          tickLine={false}
        />
        <ChartTooltip
          cursor={{ fill: 'hsl(var(--muted))' }}
          content={({ active, payload }) => {
            const point = payload?.[0]?.payload as (typeof data)[number] | undefined;
            if (!active || !point) return null;
            return (
              <div className="rounded-lg border bg-popover px-3 py-2 text-sm shadow-raised">
                <p className="money font-semibold">
                  {formatMoney(point.amountMinor, currency, locale)}
                </p>
                <p className="text-muted-foreground">{shortDate(point.day)}</p>
              </div>
            );
          }}
        />
        <Bar
          dataKey="amount"
          fill="var(--color-amount)"
          radius={[4, 4, 0, 0]}
          maxBarSize={20}
          isAnimationActive={false}
        />
      </BarChart>
    </ChartContainer>
  );
}
