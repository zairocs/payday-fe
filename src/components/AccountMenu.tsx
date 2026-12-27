import { useLocation, useNavigate } from 'react-router-dom';
import { ChevronsUpDown, LogOut, Moon, Settings, Sun } from 'lucide-react';
import type { User } from '@/domain';
import { shortName } from '@/lib/person';
import { cn } from '@/lib/utils';
import { Avatar } from '@/components/shared/Avatar';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { MenuItem } from '@/components/shared/MenuItem';

interface AccountMenuProps {
  user: User;
  isDark: boolean;
  onToggleTheme: () => void;
  onSignOut: () => void;
}

/** Who is signed in, at the bottom of the sidebar. Opens account actions. */
export function AccountMenu({ user, isDark, onToggleTheme, onSignOut }: AccountMenuProps) {
  const navigate = useNavigate();
  const inSettings = useLocation().pathname === '/settings';
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="bare"
          size="none"
          aria-label={`Account menu for ${user.name}`}
          className={cn(
            'w-full justify-start gap-3 p-2 text-left text-sm hover:bg-muted focus-visible:ring-inset focus-visible:ring-offset-0 data-[state=open]:bg-muted',
            inSettings && 'bg-muted',
          )}
        >
          <Avatar name={user.name} />
          <Person user={user} />
          <ChevronsUpDown className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        side="top"
        align="start"
        className="w-[var(--radix-dropdown-menu-trigger-width)] data-[state=open]:slide-in-from-bottom-1"
      >
        <MenuItem icon={Settings} label="Settings" onSelect={() => navigate('/settings')} />
        <MenuItem
          icon={isDark ? Sun : Moon}
          label={isDark ? 'Use light theme' : 'Use dark theme'}
          onSelect={onToggleTheme}
        />
        <DropdownMenuSeparator />
        <MenuItem icon={LogOut} label="Sign out" onSelect={onSignOut} />
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function Person({ user }: { user: User }) {
  return (
    <span className="min-w-0 flex-1 leading-tight">
      <span className="block truncate text-sm font-semibold">{shortName(user.name)}</span>
      <span className="mt-0.5 block truncate text-xs font-normal text-muted-foreground">
        {user.email}
      </span>
    </span>
  );
}
