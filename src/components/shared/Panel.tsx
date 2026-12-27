import { useId } from 'react';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { cn } from '@/lib/utils';

interface PanelProps {
  title?: string;
  description?: string;
  /** A button, or a search box. Drops below the title when there isn't room. */
  action?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}

/**
 * Flat surface that groups related rows. Children manage their own horizontal padding.
 * Side-by-side panels stretch to one height: empty states centre and page controls sit at the bottom.
 */
export function Panel({ title, description, action, className, children }: PanelProps) {
  const headingId = useId();
  return (
    <Card
      role={title ? 'region' : undefined}
      aria-labelledby={title ? headingId : undefined}
      className={cn('flex min-w-0 flex-col overflow-hidden', className)}
    >
      {title && (
        <CardHeader className="flex-row flex-wrap items-center justify-between gap-x-4 gap-y-3 space-y-0 px-4 py-4 md:px-5">
          <div className="min-w-0">
            <CardTitle id={headingId}>{title}</CardTitle>
            {description && <CardDescription>{description}</CardDescription>}
          </div>
          {action}
        </CardHeader>
      )}
      {children}
    </Card>
  );
}
