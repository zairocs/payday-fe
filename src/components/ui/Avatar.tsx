import { cn } from '@/lib/utils';
import { initials } from '@/lib/person';

/** Initials in a circle. Decorative, so always show the name beside it. */
export function Avatar({ name, size = 'md' }: { name: string; size?: 'md' | 'lg' }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'flex shrink-0 select-none items-center justify-center rounded-full bg-primary font-semibold text-primary-foreground',
        size === 'lg' ? 'h-14 w-14 text-lg' : 'h-9 w-9 text-sm',
      )}
    >
      {initials(name)}
    </span>
  );
}
