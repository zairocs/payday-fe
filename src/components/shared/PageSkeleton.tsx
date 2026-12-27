import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';

/** Wraps a page's placeholders. Screen readers hear only the label. */
export function SkeletonPage({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div role="status" aria-label={label} className="space-y-4 md:space-y-5">
      {children}
    </div>
  );
}

export function HeaderSkeleton({ action = true }: { action?: boolean }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="w-full max-w-72">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="mt-2 h-5 w-full" />
      </div>
      {action && <Skeleton className="h-11 w-full rounded-md sm:w-36 lg:h-10" />}
    </div>
  );
}

/** Matches StatStrip: three figures are rows on phones, four sit two by two. */
export function StatStripSkeleton({ count }: { count: 3 | 4 }) {
  const rows = count === 3;
  return (
    <Card
      className={cn(
        'grid gap-px overflow-hidden bg-border',
        rows ? 'sm:grid-cols-3' : 'grid-cols-2 lg:grid-cols-4',
      )}
    >
      {Array.from({ length: count }, (_, i) => (
        <div
          key={i}
          className={cn(
            'bg-card px-4 py-3.5 sm:px-5 sm:py-4',
            rows && 'flex items-center justify-between sm:block',
          )}
        >
          <Skeleton className="h-4 w-20" />
          <Skeleton className={cn('h-6 w-28', rows ? 'sm:mt-2.5' : 'mt-2.5')} />
        </div>
      ))}
    </Card>
  );
}

/** Rows of a list: a name with a line under it, and an amount. */
export function RowsSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="divide-y border-t">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex min-h-16 items-center justify-between gap-6 px-4 py-3 md:px-5">
          <div className="min-w-0 flex-1 space-y-2">
            <Skeleton className="h-4 w-3/5 max-w-52" />
            <Skeleton className="h-3.5 w-2/5 max-w-36" />
          </div>
          <Skeleton className="hidden h-2 w-1/4 md:block" />
          <Skeleton className="h-4 w-20 shrink-0" />
        </div>
      ))}
    </div>
  );
}

interface PanelSkeletonProps {
  rows?: number;
  /** A search box or filter in the panel's header. */
  toolbar?: boolean;
  className?: string;
  /** Replaces the rows, such as with a chart. */
  children?: React.ReactNode;
}

export function PanelSkeleton({ rows, toolbar, className, children }: PanelSkeletonProps) {
  return (
    <Card className={cn('min-w-0 overflow-hidden', className)}>
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-4 md:px-5">
        <Skeleton className="h-6 w-32" />
        {toolbar && <Skeleton className="h-11 w-full rounded-md sm:w-64 lg:h-10" />}
      </div>
      {children ?? <RowsSkeleton rows={rows} />}
    </Card>
  );
}

const BARS = ['h-2/5', 'h-3/4', 'h-1/2', 'h-full', 'h-1/3', 'h-3/5', 'h-4/5', 'h-1/4'];

export function ChartSkeleton() {
  return (
    <div className="flex h-64 items-end gap-3 px-4 pb-5 md:gap-6 md:px-5">
      {BARS.map((height) => (
        <Skeleton key={height} className={cn('flex-1 rounded-b-none rounded-t', height)} />
      ))}
    </div>
  );
}

interface PageSkeletonProps {
  label: string;
  action?: boolean;
  stats?: 3 | 4;
  toolbar?: boolean;
  rows?: number;
}

/** A standard list page: heading, summary figures, then a panel of rows. */
export function PageSkeleton({ label, action, stats, toolbar, rows }: PageSkeletonProps) {
  return (
    <SkeletonPage label={label}>
      <HeaderSkeleton action={action} />
      {stats && <StatStripSkeleton count={stats} />}
      <PanelSkeleton toolbar={toolbar} rows={rows} />
    </SkeletonPage>
  );
}
