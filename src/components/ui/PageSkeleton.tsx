import { Skeleton } from '@/components/ui/States';

/** Loading placeholder shaped like a standard page: heading, summary, table. */
export function PageSkeleton({ label }: { label: string }) {
  return (
    <div className="space-y-5" role="status" aria-label={label}>
      <Skeleton className="h-14" />
      <Skeleton className="h-20" />
      <Skeleton className="h-64" />
    </div>
  );
}
