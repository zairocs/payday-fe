import { AlertTriangle, Check, CircleAlert } from 'lucide-react';
import { Badge } from '@/components/ui/badge';

const TONES = {
  good: { icon: Check, variant: 'success' },
  warning: { icon: CircleAlert, variant: 'outline' },
  critical: { icon: AlertTriangle, variant: 'danger' },
} as const;

interface StatusBadgeProps {
  tone: keyof typeof TONES;
  children: React.ReactNode;
}

/** Green and red are for money status only. Status always carries an icon and words, never colour alone. */
export function StatusBadge({ tone, children }: StatusBadgeProps) {
  const { icon: Icon, variant } = TONES[tone];
  return (
    <Badge variant={variant} className="shrink-0 gap-1 whitespace-nowrap px-2">
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      {children}
    </Badge>
  );
}
