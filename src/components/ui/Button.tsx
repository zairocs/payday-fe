import { forwardRef } from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { LoaderCircle, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

const buttonStyles = cva(
  'inline-flex select-none items-center justify-center gap-2 whitespace-nowrap rounded-lg font-semibold transition-[color,background-color,border-color,box-shadow,transform] duration-150 active:translate-y-px disabled:pointer-events-none disabled:opacity-55 [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        /** The main action on a screen or form. */
        primary:
          'bg-primary text-primary-foreground shadow-button hover:bg-primary-hover hover:shadow-button-hover active:shadow-none',
        /** Actions beside or below the main one. */
        secondary:
          'border border-foreground/15 bg-surface text-foreground shadow-control hover:border-primary/50 hover:bg-accent hover:text-accent-foreground active:shadow-none',
        /** The everyday action on a row in a list. */
        soft: 'bg-primary-soft text-accent-foreground hover:bg-primary hover:text-primary-foreground',
        ghost: 'text-muted-foreground hover:bg-primary-soft hover:text-accent-foreground',
        destructive:
          'bg-destructive text-destructive-foreground shadow-control hover:bg-destructive/90 active:shadow-none',
        /** A quiet button that turns red, for delete icons on rows. */
        'ghost-destructive': 'text-muted-foreground hover:bg-destructive/10 hover:text-destructive',
        /** For use on the blue card. */
        inverse:
          'bg-white text-[#1B3A8F] shadow-control hover:bg-[#E8EFFC] focus-visible:ring-white focus-visible:ring-offset-hero active:shadow-none',
        /** Behaviour only, for places with their own look such as the phone tab bar. */
        bare: '',
      },
      size: {
        sm: 'h-9 px-3.5 text-sm [&_svg]:h-4 [&_svg]:w-4',
        md: 'h-11 px-5 text-sm [&_svg]:h-[18px] [&_svg]:w-[18px]',
        icon: 'h-10 w-10 [&_svg]:h-[18px] [&_svg]:w-[18px]',
        'icon-sm': 'h-9 min-w-9 px-2 text-sm [&_svg]:h-4 [&_svg]:w-4',
        'icon-lg': 'h-12 w-12 rounded-xl [&_svg]:h-6 [&_svg]:w-6',
        none: '',
      },
      fullWidth: {
        true: 'w-full',
        /** Full width on phones only. */
        mobile: 'w-full sm:w-auto',
      },
    },
    defaultVariants: { variant: 'primary', size: 'md' },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonStyles> {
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
  const styles = cn(buttonStyles({ variant, size, fullWidth }), className);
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

interface IconButtonProps extends Omit<
  ButtonProps,
  'children' | 'asChild' | 'loadingText' | 'fullWidth' | 'aria-label'
> {
  icon: LucideIcon;
  /** Read out by screen readers, so say what it acts on: "Delete Rent". */
  label: string;
}

/** A button with only an icon. The label is always required. */
export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  { label, variant = 'ghost', size = 'icon', ...props },
  ref,
) {
  return (
    <Button ref={ref} variant={variant} size={size} aria-label={label} title={label} {...props} />
  );
});
