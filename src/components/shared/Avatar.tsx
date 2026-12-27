import { Avatar as AvatarRoot, AvatarFallback } from '@/components/ui/avatar';
import { initials } from '@/lib/person';

/** Initials in a circle. Decorative, so always show the name beside it. */
export function Avatar({ name, size = 'md' }: { name: string; size?: 'md' | 'lg' }) {
  return (
    <AvatarRoot
      aria-hidden="true"
      className={size === 'lg' ? 'h-14 w-14 text-lg' : 'h-9 w-9 text-sm'}
    >
      <AvatarFallback className="select-none bg-primary font-semibold text-primary-foreground">
        {initials(name)}
      </AvatarFallback>
    </AvatarRoot>
  );
}
