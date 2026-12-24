import { cn } from '@/lib/utils';

interface MeterProps {
  /** 0 to 100. Values outside the range are clamped. */
  percent: number;
  label: string;
  className?: string;
}

export function Meter({ percent, label, className }: MeterProps) {
  const value = Math.min(100, Math.max(0, Math.round(percent)));
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={value}
      className={cn('h-2 w-full overflow-hidden rounded-full bg-primary/15', className)}
    >
      <div
        className="h-full rounded-full bg-primary transition-[width] duration-500"
        style={{ width: `${value}%` }}
      />
    </div>
  );
}
