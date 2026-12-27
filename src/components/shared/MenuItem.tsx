import type { LucideIcon } from 'lucide-react';
import { DropdownMenuItem } from '@/components/ui/dropdown-menu';

interface MenuItemProps {
  icon: LucideIcon;
  label: string;
  destructive?: boolean;
  onSelect: () => void;
}

export function MenuItem({ icon: Icon, label, destructive, onSelect }: MenuItemProps) {
  return (
    <DropdownMenuItem
      onSelect={onSelect}
      className={
        destructive ? 'text-destructive focus:bg-destructive/10 focus:text-destructive' : undefined
      }
    >
      <Icon aria-hidden="true" />
      {label}
    </DropdownMenuItem>
  );
}
