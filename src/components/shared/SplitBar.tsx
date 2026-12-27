import { cn } from '@/lib/utils';

/** A row of blocks sized by share. Decorative: the numbers are always shown beside it. */
export function SplitBar({ parts }: { parts: Array<{ percent: number; locked: boolean }> }) {
  return (
    <div className="flex h-10 gap-[2px]" aria-hidden="true">
      {parts.map(
        (part, i) =>
          part.percent > 0 && (
            <span
              key={i}
              className={cn(
                'rounded-[4px] transition-[flex-grow] duration-200',
                part.locked ? 'bg-muted-foreground/45' : 'bg-primary',
              )}
              style={{ flex: `${part.percent} 1 0` }}
            />
          ),
      )}
    </div>
  );
}
