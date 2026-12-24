import { forwardRef } from 'react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

/** Shared by inputs, dropdowns and pickers, so every control has the same frame. */
export const controlStyles =
  'w-full rounded-lg border border-input bg-surface text-foreground shadow-control transition-[border-color,box-shadow] duration-150 placeholder:text-muted-foreground/80 hover:border-primary/70 focus-visible:border-primary focus-visible:ring-[3px] focus-visible:ring-primary/25 focus-visible:ring-offset-0 disabled:cursor-not-allowed disabled:opacity-60 aria-[invalid=true]:border-destructive aria-[invalid=true]:focus-visible:ring-destructive/25';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  icon?: LucideIcon;
  /** Fixed text before the value, such as a currency. */
  leading?: string;
  /** A control inside the right edge, such as show password. */
  trailing?: React.ReactNode;
  inputSize?: 'md' | 'lg';
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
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
      <input
        ref={ref}
        className={cn(
          controlStyles,
          inputSize === 'lg' ? 'figure h-14 px-3 text-2xl' : 'h-11 px-3 text-base md:text-sm',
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
