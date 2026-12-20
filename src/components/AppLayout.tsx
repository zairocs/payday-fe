import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import * as AlertDialog from '@radix-ui/react-alert-dialog';
import {
  LayoutDashboard,
  Receipt,
  Repeat,
  Clock,
  PiggyBank,
  HandCoins,
  BarChart3,
  Settings,
  ShieldCheck,
  Sun,
  Moon,
  LogOut,
  Wallet,
  Search,
  Plus,
  PanelLeftOpen,
  PanelLeftClose,
} from 'lucide-react';
import { PermissionKey, ThemeMode, can } from '@/domain';
import { useAuthStore } from '@/store/authStore';
import { useTheme } from '@/components/ThemeProvider';
import { apiClient } from '@/lib/api/client';
import { cn } from '@/lib/utils';
import { CommandPalette } from '@/components/CommandPalette';
import { QuickAddSheet } from '@/components/QuickAddSheet';

const PAGE_TITLES: Record<string, string> = {
  '/': 'Dashboard',
  '/expenses': 'Expenses',
  '/recurring': 'Recurring bills',
  '/wait-queue': 'Wait queue',
  '/sinking-funds': 'Sinking funds',
  '/loans': 'Loans',
  '/reports': 'Reports',
  '/settings': 'Settings',
  '/privacy': 'Privacy Policy',
  '/admin': 'Admin overview',
  '/admin/users': 'Users',
  '/admin/audit': 'Audit log',
};

export function AppLayout() {
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const { theme, setTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();

  const [railExpanded, setRailExpanded] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [signOutOpen, setSignOutOpen] = useState(false);

  const canAccessAdmin = can(user, PermissionKey.ADMIN_ACCESS);
  const pageTitle = PAGE_TITLES[location.pathname] ?? 'Paydrop';

  useEffect(() => {
    function handleKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      }
    }
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, []);

  const navItems = [
    { to: '/', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/expenses', label: 'Expenses', icon: Receipt },
    { to: '/recurring', label: 'Recurring', icon: Repeat },
    { to: '/wait-queue', label: 'Wait Queue', icon: Clock },
    { to: '/sinking-funds', label: 'Sinking Funds', icon: PiggyBank },
    { to: '/loans', label: 'Loans', icon: HandCoins },
    { to: '/reports', label: 'Reports', icon: BarChart3 },
    { to: '/settings', label: 'Settings', icon: Settings },
    ...(canAccessAdmin ? [{ to: '/admin', label: 'Admin', icon: ShieldCheck }] : []),
  ];

  async function handleLogout() {
    await apiClient.logout();
    logout();
    navigate('/login');
  }

  return (
    <div className="min-h-screen flex bg-background text-foreground">
      {/* Slim Collapsible Desktop Icon Rail */}
      <aside
        className={cn(
          'hidden md:flex flex-col justify-between border-r border-border/70 bg-surface sticky top-0 h-screen py-4 transition-all duration-200 z-30',
          railExpanded ? 'w-60 px-3' : 'w-[72px] px-2 items-center',
        )}
      >
        <div className="space-y-6 w-full">
          <div className={cn('flex items-center gap-3 px-2', !railExpanded && 'justify-center')}>
            <div className="h-10 w-10 rounded-2xl bg-primary text-primary-foreground flex items-center justify-center shrink-0 shadow-sm">
              <Wallet className="h-5 w-5" />
            </div>
            {railExpanded && (
              <span className="font-bold text-lg tracking-tight">Paydrop</span>
            )}
          </div>

          <nav className="space-y-1 w-full" aria-label="Main navigation">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                title={item.label}
                className={({ isActive }) =>
                  cn(
                    'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all',
                    !railExpanded && 'justify-center px-0 h-10 w-10 mx-auto',
                    isActive
                      ? 'bg-primary-soft text-primary'
                      : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                  )
                }
              >
                <item.icon className="h-[18px] w-[18px] shrink-0" />
                {railExpanded && <span className="truncate">{item.label}</span>}
              </NavLink>
            ))}
          </nav>
        </div>

        <div className="space-y-2 w-full">
          <button
            type="button"
            onClick={() => setRailExpanded((v) => !v)}
            className={cn(
              'flex items-center gap-3 rounded-xl px-3 py-2 text-sm text-muted-foreground hover:bg-muted hover:text-foreground w-full',
              !railExpanded && 'justify-center px-0 h-10 w-10 mx-auto',
            )}
            aria-label={railExpanded ? 'Collapse sidebar' : 'Expand sidebar'}
          >
            {railExpanded ? (
              <>
                <PanelLeftClose className="h-4 w-4 shrink-0" />
                <span>Collapse</span>
              </>
            ) : (
              <PanelLeftOpen className="h-4 w-4 shrink-0" />
            )}
          </button>
          <button
            type="button"
            onClick={() => setSignOutOpen(true)}
            title="Sign out"
            className={cn(
              'flex items-center gap-3 rounded-xl px-3 py-2 text-sm text-muted-foreground hover:bg-destructive/10 hover:text-destructive w-full',
              !railExpanded && 'justify-center px-0 h-10 w-10 mx-auto',
            )}
          >
            <LogOut className="h-4 w-4 shrink-0" />
            {railExpanded && <span>Sign out</span>}
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Glass Top Bar */}
        <header className="sticky top-0 z-20 glass-bar border-b border-border/60 px-4 md:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="md:hidden h-8 w-8 rounded-xl bg-primary text-primary-foreground flex items-center justify-center shrink-0">
              <Wallet className="h-4 w-4" />
            </div>
            <span className="text-sm font-semibold text-muted-foreground truncate">
              Paydrop · <span className="text-foreground">{pageTitle}</span>
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="hidden sm:inline-flex items-center gap-2 rounded-full border border-border/80 bg-surface/80 px-3.5 py-1.5 text-xs text-muted-foreground hover:text-foreground hover:bg-surface transition-colors"
            >
              <Search className="h-3.5 w-3.5" />
              <span>Search...</span>
              <kbd className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium">⌘K</kbd>
            </button>

            <button
              type="button"
              onClick={() => setQuickAddOpen(true)}
              className="hidden md:inline-flex items-center gap-1.5 rounded-full bg-primary text-primary-foreground px-3.5 py-1.5 text-xs font-semibold hover:opacity-90 transition-opacity"
            >
              <Plus className="h-3.5 w-3.5" />
              Add expense
            </button>

            <button
              type="button"
              onClick={() => setTheme(theme === ThemeMode.DARK ? ThemeMode.LIGHT : ThemeMode.DARK)}
              className="h-9 w-9 rounded-full border border-border/80 bg-surface/80 flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-surface"
              aria-label="Toggle theme"
            >
              {theme === ThemeMode.DARK ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            <NavLink
              to="/settings"
              className="h-9 w-9 rounded-full bg-primary-soft text-primary font-bold text-xs flex items-center justify-center"
              title={user?.name}
            >
              {(user?.name ?? 'U').slice(0, 1).toUpperCase()}
            </NavLink>
          </div>
        </header>

        <main className="flex-1 pb-24 md:pb-10 px-4 sm:px-6 md:px-8 py-6 max-w-[1400px] w-full mx-auto">
          <Outlet />
        </main>
      </div>

      {/* Mobile Bottom Tab Bar with Floating "+" */}
      <nav
        className="md:hidden fixed bottom-0 left-0 right-0 glass-bar border-t border-border/70 h-16 px-2 flex items-center justify-around z-30"
        aria-label="Mobile navigation"
      >
        <NavLink
          to="/"
          end
          className={({ isActive }) =>
            cn(
              'flex flex-col items-center gap-0.5 text-[11px] font-medium px-2',
              isActive ? 'text-primary' : 'text-muted-foreground',
            )
          }
        >
          <LayoutDashboard className="h-5 w-5" />
          Home
        </NavLink>
        <NavLink
          to="/expenses"
          className={({ isActive }) =>
            cn(
              'flex flex-col items-center gap-0.5 text-[11px] font-medium px-2',
              isActive ? 'text-primary' : 'text-muted-foreground',
            )
          }
        >
          <Receipt className="h-5 w-5" />
          Expenses
        </NavLink>

        <button
          type="button"
          onClick={() => setQuickAddOpen(true)}
          aria-label="Quick add expense"
          className="-mt-6 h-14 w-14 rounded-full bg-primary text-primary-foreground shadow-lg flex items-center justify-center ring-4 ring-background"
        >
          <Plus className="h-6 w-6" />
        </button>

        <NavLink
          to="/reports"
          className={({ isActive }) =>
            cn(
              'flex flex-col items-center gap-0.5 text-[11px] font-medium px-2',
              isActive ? 'text-primary' : 'text-muted-foreground',
            )
          }
        >
          <BarChart3 className="h-5 w-5" />
          Reports
        </NavLink>
        <NavLink
          to="/settings"
          className={({ isActive }) =>
            cn(
              'flex flex-col items-center gap-0.5 text-[11px] font-medium px-2',
              isActive ? 'text-primary' : 'text-muted-foreground',
            )
          }
        >
          <Settings className="h-5 w-5" />
          Settings
        </NavLink>
      </nav>

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        onQuickAdd={() => setQuickAddOpen(true)}
      />
      <QuickAddSheet open={quickAddOpen} onClose={() => setQuickAddOpen(false)} />

      <AlertDialog.Root open={signOutOpen} onOpenChange={setSignOutOpen}>
        <AlertDialog.Portal>
          <AlertDialog.Overlay className="fixed inset-0 z-50 bg-black/45 backdrop-blur-sm" />
          <AlertDialog.Content className="fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 -translate-y-1/2 rounded-2xl border bg-popover p-6 shadow-2xl space-y-4">
            <div className="space-y-1.5">
              <AlertDialog.Title className="text-lg font-bold">Sign out?</AlertDialog.Title>
              <AlertDialog.Description className="text-sm text-muted-foreground">
                You will be returned to the sign-in screen. Your saved data remains in this browser.
              </AlertDialog.Description>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <AlertDialog.Cancel asChild>
                <button
                  type="button"
                  className="rounded-xl border px-4 py-2 text-sm font-medium hover:bg-muted"
                >
                  Cancel
                </button>
              </AlertDialog.Cancel>
              <AlertDialog.Action asChild>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="rounded-xl bg-destructive text-destructive-foreground px-4 py-2 text-sm font-semibold hover:opacity-90"
                >
                  Sign out
                </button>
              </AlertDialog.Action>
            </div>
          </AlertDialog.Content>
        </AlertDialog.Portal>
      </AlertDialog.Root>
    </div>
  );
}
