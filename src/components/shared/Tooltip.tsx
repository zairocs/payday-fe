import {
  Tooltip as TooltipRoot,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';

interface TooltipProps {
  content: React.ReactNode;
  delay?: number;
  /** One element that takes a ref, such as a button. */
  children: React.ReactElement;
}

export function Tooltip({ content, delay = 400, children }: TooltipProps) {
  return (
    <TooltipProvider delayDuration={delay}>
      <TooltipRoot>
        <TooltipTrigger
          asChild
          onFocus={(e) => {
            // Focus also moves when a dialog opens or closes. Only show it for keyboard users.
            if (document.documentElement.dataset.input !== 'keyboard') e.preventDefault();
          }}
        >
          {children}
        </TooltipTrigger>
        <TooltipContent sideOffset={6} collisionPadding={12}>
          {content}
        </TooltipContent>
      </TooltipRoot>
    </TooltipProvider>
  );
}
