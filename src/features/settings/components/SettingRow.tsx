import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

interface SettingRowProps {
  icon: LucideIcon;
  title: string;
  description?: string;
  /** Puts a wide control below the text on phones. */
  wide?: boolean;
  children?: React.ReactNode;
}

/** One setting: what it is on the left, its value or action on the right. */
export function SettingRow({ icon: Icon, title, description, wide, children }: SettingRowProps) {
  return (
    <li
      className={cn(
        'flex gap-x-6 gap-y-3 px-4 py-4 md:px-5',
        wide ? 'flex-col sm:flex-row sm:items-center' : 'items-center',
      )}
    >
      <div className="flex min-w-0 flex-1 items-start gap-3.5">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-accent-foreground">
          <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
        </span>
        <div className={cn('min-w-0', !description && 'self-center')}>
          <p className="break-words font-medium">{title}</p>
          {description && (
            <p className="break-words text-sm text-muted-foreground">{description}</p>
          )}
        </div>
      </div>
      {children && <div className={cn('shrink-0', wide && 'w-full sm:w-64')}>{children}</div>}
    </li>
  );
}
