import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { formatMoney } from '@/domain';
import { formatDate } from '@/lib/date';

interface DailyChartProps {
  days: Array<{ day: string; amountMinor: number }>;
  currency: string;
  locale: string;
}

/** Spend per day as bars. Fills its parent's height. */
export function DailyChart({ days, currency, locale }: DailyChartProps) {
  const data = days.map((d) => ({ ...d, amount: d.amountMinor / 100 }));
  const shortDate = (day: string) => formatDate(day, locale, { day: 'numeric', month: 'short' });
  return (
    <ResponsiveContainer width="100%" height="100%">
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
        <Tooltip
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
          fill="hsl(var(--primary))"
          radius={[4, 4, 0, 0]}
          maxBarSize={20}
          isAnimationActive={false}
        />
      </BarChart>
    </ResponsiveContainer>
  );
}
