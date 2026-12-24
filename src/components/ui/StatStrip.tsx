interface StatStripProps {
  label: string;
  stats: Array<{ label: string; value: React.ReactNode }>;
}

const COLUMNS: Record<number, string> = { 3: 'sm:grid-cols-3', 4: 'grid-cols-2 lg:grid-cols-4' };

/** Related summary figures in one card, separated by hairlines (the gap shows the border colour). */
export function StatStrip({ label, stats }: StatStripProps) {
  return (
    <dl
      aria-label={label}
      className={`grid gap-px overflow-hidden rounded-xl border bg-border ${COLUMNS[stats.length] ?? ''}`}
    >
      {stats.map((stat) => (
        <div key={stat.label} className="min-w-0 bg-card px-4 py-3.5 sm:px-5 sm:py-4">
          <dt className="text-sm text-muted-foreground">{stat.label}</dt>
          <dd className="mt-0.5 text-lg sm:text-xl">{stat.value}</dd>
        </div>
      ))}
    </dl>
  );
}
