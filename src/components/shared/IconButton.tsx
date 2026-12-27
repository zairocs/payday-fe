import { forwardRef } from 'react';
import type { LucideIcon } from 'lucide-react';
import { Button, type ButtonProps } from '@/components/ui/button';
import { Tooltip } from '@/components/shared/Tooltip';

interface IconButtonProps extends Omit<
  ButtonProps,
  'children' | 'asChild' | 'loadingText' | 'fullWidth' | 'aria-label'
> {
  icon: LucideIcon;
  /** Read out by screen readers, so say what it acts on: "Delete Rent". */
  label: string;
  /** Shows the label on hover. Turn off where the icon is obvious, such as closing a dialog. */
  tooltip?: boolean;
}

/** A button with only an icon. The label is always required. */
export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  { label, tooltip = true, variant = 'ghost', size = 'icon', ...props },
  ref,
) {
  const button = <Button ref={ref} variant={variant} size={size} aria-label={label} {...props} />;
  return tooltip ? <Tooltip content={label}>{button}</Tooltip> : button;
});
