import { Progress } from '@/components/ui/progress';

interface MeterProps {
  /** 0 to 100. Values outside the range are clamped. */
  percent: number;
  label: string;
  className?: string;
}

export function Meter({ percent, label, className }: MeterProps) {
  const value = Math.min(100, Math.max(0, Math.round(percent)));
  return <Progress value={value} aria-label={label} className={className} />;
}
