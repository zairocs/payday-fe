import * as RadixMenu from '@radix-ui/react-dropdown-menu';
import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

export const Menu = RadixMenu.Root;
export const MenuTrigger = RadixMenu.Trigger;

export function MenuContent({ className, ...props }: RadixMenu.DropdownMenuContentProps) {
  return (
    <RadixMenu.Portal>
      <RadixMenu.Content
        sideOffset={8}
        collisionPadding={12}
        className={cn(
          'z-50 min-w-44 rounded-xl border bg-popover p-1 text-popover-foreground shadow-raised duration-150 data-[state=open]:animate-in data-[state=open]:fade-in-0',
          className,
        )}
        {...props}
      />
    </RadixMenu.Portal>
  );
}

export function MenuSeparator() {
  return <RadixMenu.Separator className="my-1 h-px bg-border" />;
}

interface MenuItemProps {
  icon: LucideIcon;
  label: string;
  destructive?: boolean;
  onSelect: () => void;
}

export function MenuItem({ icon: Icon, label, destructive, onSelect }: MenuItemProps) {
  return (
    <RadixMenu.Item
      onSelect={onSelect}
      className={cn(
        'flex h-10 cursor-pointer select-none items-center gap-3 rounded-lg px-3 text-sm font-medium outline-none ring-0 ring-offset-0',
        destructive
          ? 'text-destructive data-[highlighted]:bg-destructive/10'
          : 'data-[highlighted]:bg-primary-soft data-[highlighted]:text-accent-foreground',
      )}
    >
      <Icon className="h-4 w-4" aria-hidden="true" />
      {label}
    </RadixMenu.Item>
  );
}
