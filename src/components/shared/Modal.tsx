import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { cn } from '@/lib/utils';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  size?: 'md' | 'lg';
  children: React.ReactNode;
}

/** A dialog whose heading stays put while its content scrolls. */
export function Modal({ open, onClose, title, description, size = 'md', children }: ModalProps) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent
        {...(description ? {} : { 'aria-describedby': undefined })}
        className={cn('flex flex-col gap-0 p-0', size === 'lg' ? 'md:max-w-xl' : 'md:max-w-md')}
      >
        <DialogHeader className="space-y-0 pb-2 pl-5 pr-16 pt-4">
          <DialogTitle>{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
        <div className="overflow-y-auto px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-2">
          {children}
        </div>
      </DialogContent>
    </Dialog>
  );
}
