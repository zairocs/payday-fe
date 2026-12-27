import { forwardRef } from 'react';
import type { LucideIcon } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

export interface InputGroupProps extends React.InputHTMLAttributes<HTMLInputElement> {
  icon?: LucideIcon;
  /** Fixed text before the value, such as a currency. */
  leading?: string;
  /** A control inside the right edge, such as show password. */
  trailing?: React.ReactNode;
  inputSize?: 'md' | 'lg';
}

/** The shadcn input, with room for an icon, a currency or a button inside it. */
export const InputGroup = forwardRef<HTMLInputElement, InputGroupProps>(function InputGroup(
  { icon: Icon, leading, trailing, inputSize = 'md', className, ...props },
  ref,
) {
  return (
    <div className="relative">
      {Icon && (
        <Icon
          className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden="true"
        />
      )}
      {leading && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm font-semibold text-muted-foreground"
        >
          {leading}
        </span>
      )}
      <Input
        ref={ref}
        className={cn(
          inputSize === 'lg' && 'figure h-14 text-2xl md:text-2xl',
          Icon && 'pl-9',
          leading && 'pl-14',
          trailing && 'pr-12',
          className,
        )}
        {...props}
      />
      {trailing && <div className="absolute inset-y-0 right-1 flex items-center">{trailing}</div>}
    </div>
  );
});
