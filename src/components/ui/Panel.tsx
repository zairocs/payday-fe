import { useId } from 'react';
import { cn } from '@/lib/utils';

interface PanelProps {
  title?: string;
  description?: string;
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
    <section
      aria-labelledby={title ? headingId : undefined}
      className={cn(
        'flex min-w-0 flex-col overflow-hidden rounded-xl border bg-card text-card-foreground',
        className,
      )}
    >
      {title && (
        <div className="flex items-start justify-between gap-4 px-4 py-4 md:px-5">
          <div>
            <h2 id={headingId} className="font-semibold">
              {title}
            </h2>
            {description && <p className="text-sm text-muted-foreground">{description}</p>}
          </div>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}
