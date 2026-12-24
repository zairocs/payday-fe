import {
  BarChart3,
  Clock,
  HandCoins,
  LayoutDashboard,
  PiggyBank,
  Receipt,
  Repeat,
  ScrollText,
  Settings,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { PermissionKey, can, type User } from '@/domain';

export interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  /** Match the path exactly, for routes that are a prefix of others. */
  end?: boolean;
  permission?: PermissionKey;
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

const GROUPS: NavGroup[] = [
  {
    label: 'This month',
    items: [
      { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
      { to: '/expenses', label: 'Expenses', icon: Receipt },
      { to: '/recurring', label: 'Recurring bills', icon: Repeat },
      { to: '/reports', label: 'Reports', icon: BarChart3 },
    ],
  },
  {
    label: 'Planning',
    items: [
      { to: '/wait-queue', label: 'Wait queue', icon: Clock },
      { to: '/sinking-funds', label: 'Sinking funds', icon: PiggyBank },
      { to: '/loans', label: 'Loans', icon: HandCoins },
    ],
  },
  {
    label: 'Account',
    items: [{ to: '/settings', label: 'Settings', icon: Settings }],
  },
  {
    label: 'Admin',
    items: [
      { to: '/admin/users', label: 'Users', icon: Users, permission: PermissionKey.USERS_READ },
      {
        to: '/admin/audit',
        label: 'Audit log',
        icon: ScrollText,
        permission: PermissionKey.AUDIT_READ,
      },
    ],
  },
];

/** Navigation groups with anything the user can't open removed. */
export function getNavGroups(user: User | null): NavGroup[] {
  return GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) => !item.permission || can(user, item.permission)),
  })).filter((group) => group.items.length > 0);
}
