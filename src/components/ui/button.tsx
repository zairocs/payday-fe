import { forwardRef } from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { LoaderCircle, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex select-none items-center justify-center gap-2 whitespace-nowrap rounded-md font-medium transition-colors duration-150 disabled:pointer-events-none disabled:opacity-50 [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        /** The main action on a screen or form. */
        default: 'bg-primary text-primary-foreground hover:bg-primary-hover',
        /** Every other action. */
        outline:
          'border border-foreground/20 bg-surface text-foreground hover:border-foreground/30 hover:bg-muted',
        secondary: 'bg-secondary text-secondary-foreground hover:bg-secondary/80',
        ghost: 'text-muted-foreground hover:bg-muted hover:text-foreground',
        destructive: 'bg-destructive text-destructive-foreground hover:bg-destructive/90',
        /** A quiet button that turns red, for delete icons on rows. */
        'ghost-destructive': 'text-muted-foreground hover:bg-destructive/10 hover:text-destructive',
        link: 'text-accent-foreground underline-offset-4 hover:underline',
        /** For use on the blue card. */
        inverse:
          'bg-white text-[#1B3A8F] hover:bg-[#E8EFFC] focus-visible:ring-white focus-visible:ring-offset-hero',
        /** Behaviour only, for places with their own look such as the phone tab bar. */
        bare: '',
      },
      /** Taller below the desktop breakpoint, where buttons are tapped. */
      size: {
        sm: 'h-11 px-3.5 lg:h-9 text-sm [&_svg]:h-4 [&_svg]:w-4',
        default: 'h-11 px-4 text-sm lg:h-10 [&_svg]:h-[18px] [&_svg]:w-[18px]',
        icon: 'h-11 w-11 lg:h-9 lg:w-9 [&_svg]:h-[18px] [&_svg]:w-[18px]',
        'icon-sm': 'h-9 min-w-9 px-2 text-sm [&_svg]:h-4 [&_svg]:w-4',
        'icon-lg': 'h-12 w-12 rounded-lg [&_svg]:h-6 [&_svg]:w-6',
        none: '',
      },
      fullWidth: {
        true: 'w-full',
        /** Full width on phones only. */
        mobile: 'w-full sm:w-auto',
      },
    },
    defaultVariants: { variant: 'default', size: 'default' },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  /** Icon shown before the label. */
  icon?: LucideIcon;
  /** Shows a spinner and blocks presses while something is being saved. */
  loading?: boolean;
  /** Replaces the label while loading, such as "Saving…". */
  loadingText?: string;
  /** Styles the child, such as a link, as a button. Icon and loading don't apply. */
  asChild?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    asChild,
    variant,
    size,
    fullWidth,
    icon: Icon,
    loading = false,
    loadingText,
    className,
    type = 'button',
    disabled,
    children,
    ...props
  },
  ref,
) {
  const styles = cn(buttonVariants({ variant, size, fullWidth }), className);
  if (asChild) {
    return (
      <Slot ref={ref} className={styles} {...props}>
        {children}
      </Slot>
    );
  }
  return (
    <button
      ref={ref}
      type={type}
      className={styles}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading ? (
        <LoaderCircle className="animate-spin" aria-hidden="true" />
      ) : (
        Icon && <Icon aria-hidden="true" />
      )}
      {loading && loadingText ? loadingText : children}
    </button>
  );
});

export { buttonVariants };
