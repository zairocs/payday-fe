import * as React from 'react';
import { OTPInput, OTPInputContext } from 'input-otp';

import { cn } from '@/lib/utils';

const InputOTP = React.forwardRef<
  React.ElementRef<typeof OTPInput>,
  React.ComponentPropsWithoutRef<typeof OTPInput>
>(({ className, containerClassName, ...props }, ref) => (
  <OTPInput
    ref={ref}
    containerClassName={cn('flex items-center has-[:disabled]:opacity-50', containerClassName)}
    className={cn('disabled:cursor-not-allowed', className)}
    {...props}
  />
));
InputOTP.displayName = 'InputOTP';

const InputOTPGroup = React.forwardRef<HTMLDivElement, React.ComponentPropsWithoutRef<'div'>>(
  ({ className, ...props }, ref) => (
    <div ref={ref} className={cn('flex w-full items-center gap-2', className)} {...props} />
  ),
);
InputOTPGroup.displayName = 'InputOTPGroup';

const InputOTPSlot = React.forwardRef<
  HTMLDivElement,
  React.ComponentPropsWithoutRef<'div'> & { index: number; invalid?: boolean }
>(({ index, invalid, className, ...props }, ref) => {
  const { char, placeholderChar, hasFakeCaret, isActive } =
    React.useContext(OTPInputContext).slots[index] ?? {};
  return (
    <div
      ref={ref}
      className={cn(
        'relative flex h-12 min-w-0 flex-1 items-center justify-center rounded-lg border border-input bg-surface text-xl font-semibold tabular-nums',
        invalid && 'border-destructive',
        isActive && 'z-10 border-ring ring-2 ring-ring/30',
        className,
      )}
      {...props}
    >
      {char ?? (
        <span className="font-normal text-muted-foreground" aria-hidden="true">
          {!isActive && placeholderChar}
        </span>
      )}
      {hasFakeCaret && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div className="h-5 w-px bg-foreground motion-safe:animate-pulse" />
        </div>
      )}
    </div>
  );
});
InputOTPSlot.displayName = 'InputOTPSlot';

export { InputOTP, InputOTPGroup, InputOTPSlot };
