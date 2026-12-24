import { Check, X, type LucideIcon } from 'lucide-react';
import { Toaster as Sonner } from 'sonner';
import { cn } from '@/lib/utils';

function ToastIcon({ icon: Icon, className }: { icon: LucideIcon; className: string }) {
  return (
    <span className={cn('flex h-7 w-7 items-center justify-center rounded-full', className)}>
      <Icon className="h-4 w-4" strokeWidth={2.5} aria-hidden="true" />
    </span>
  );
}

/** Short messages after an action, styled like the app's cards. */
export function Toaster() {
  return (
    <Sonner
      position="top-center"
      // Below the 64px top bar, so messages never cover its controls.
      offset={{ top: 76 }}
      mobileOffset={{ top: 76, left: 16, right: 16 }}
      closeButton
      className="!font-sans"
      icons={{
        success: <ToastIcon icon={Check} className="bg-success/15 text-success" />,
        error: <ToastIcon icon={X} className="bg-destructive/15 text-destructive" />,
        close: <X className="h-4 w-4" aria-hidden="true" />,
      }}
      toastOptions={{
        unstyled: true,
        classNames: {
          toast:
            'flex w-full items-center gap-3 rounded-xl border bg-popover py-3 pl-3 pr-2 text-popover-foreground !shadow-raised sm:w-[var(--width)]',
          // Sonner positions these itself, so the overrides need to be important.
          icon: '!m-0 !h-7 !w-7 shrink-0',
          content: 'min-w-0 flex-1',
          title: 'break-words text-sm font-medium leading-snug',
          closeButton:
            'order-last !static flex !h-8 !w-8 shrink-0 !transform-none items-center justify-center !rounded-lg !border-0 !bg-transparent !text-muted-foreground hover:!bg-muted hover:!text-foreground',
        },
      }}
    />
  );
}
