import { AlertTriangle, Check, CircleAlert } from 'lucide-react';
import { cn } from '@/lib/utils';

const TONES = {
  good: { icon: Check, cls: 'text-success' },
  warning: { icon: CircleAlert, cls: 'text-foreground' },
  critical: { icon: AlertTriangle, cls: 'text-destructive' },
};

interface StatusBadgeProps {
  tone: keyof typeof TONES;
  children: React.ReactNode;
}

/** Green and red are for money status only. Status always carries an icon and words, never colour alone. */
export function StatusBadge({ tone, children }: StatusBadgeProps) {
  const { icon: Icon, cls } = TONES[tone];
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-sm font-medium',
        cls,
      )}
    >
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      {children}
    </span>
  );
}
