import { useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { BarChart3, LayoutDashboard, LogOut, Menu, Plus, Receipt } from 'lucide-react';
import { toast } from 'sonner';
import { ThemeMode } from '@/domain';
import { useAuthStore } from '@/store/authStore';
import { useTheme } from '@/components/useTheme';
import { apiClient } from '@/lib/api/client';
import { cn } from '@/lib/utils';
import { getNavGroups, type NavGroup } from '@/components/navigation';
import { AccountMenu, Person } from '@/components/AccountMenu';
import { Logo } from '@/components/Logo';
import { QuickAddSheet } from '@/components/QuickAddSheet';
import { Avatar } from '@/components/shared/Avatar';
import { Button } from '@/components/ui/button';
import { IconButton } from '@/components/shared/IconButton';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { Modal } from '@/components/shared/Modal';

function NavLinks({ groups, onNavigate }: { groups: NavGroup[]; onNavigate?: () => void }) {
  return (
    <div className="space-y-6">
      {groups.map((group) => (
        <div key={group.label}>
          <p className="px-3 pb-1.5 text-xs font-medium text-muted-foreground">{group.label}</p>
          <ul className="space-y-0.5">
            {group.items.map((item) => (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  end={item.end}
                  onClick={onNavigate}
                  className={({ isActive }) =>
                    cn(
                      'group flex h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors focus-visible:ring-inset focus-visible:ring-offset-0 lg:h-10',
                      isActive
                        ? 'bg-primary-soft text-accent-foreground'
                        : 'text-foreground hover:bg-muted',
                    )
                  }
                >
                  <item.icon
                    className="h-[18px] w-[18px] shrink-0 text-muted-foreground transition-colors group-hover:text-current group-aria-[current=page]:text-current"
                    aria-hidden="true"
                  />
                  {item.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

const tabStyles =
  'flex h-full flex-1 flex-col items-center justify-center gap-1 text-xs font-medium';

function TabLink({ to, label, icon: Icon }: { to: string; label: string; icon: typeof Menu }) {
  return (
    <NavLink
      to={to}
      end={to === '/'}
      className={({ isActive }) =>
        cn(tabStyles, isActive ? 'text-accent-foreground' : 'text-muted-foreground')
      }
    >
      <Icon className="h-5 w-5" aria-hidden="true" />
      {label}
    </NavLink>
  );
}

export function AppLayout() {
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const { isDark, setTheme } = useTheme();
  const navigate = useNavigate();
  const { pathname } = useLocation();

  const [menuOpen, setMenuOpen] = useState(false);
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [signOutOpen, setSignOutOpen] = useState(false);

  const groups = getNavGroups(user);
  const inMoreMenu = !['/', '/expenses', '/reports'].includes(pathname);

  function toggleTheme() {
    setTheme(isDark ? ThemeMode.LIGHT : ThemeMode.DARK);
  }

  async function handleLogout() {
    try {
      await apiClient.logout();
      logout();
      navigate('/login');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'You weren’t signed out. Try again.');
      throw err;
    }
  }

  return (
    <div className="flex min-h-screen text-foreground">
      <a
        href="#main"
        className="sr-only z-50 rounded-lg bg-primary px-4 py-2 font-semibold text-primary-foreground focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      >
        Skip to content
      </a>

      <aside className="sidebar sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r bg-surface text-foreground lg:flex">
        <div className="flex h-16 shrink-0 items-center border-b px-3">
          <Link
            to="/"
            className="flex rounded-lg px-3 py-1 text-white focus-visible:ring-inset focus-visible:ring-offset-0"
            aria-label="Paydrop dashboard"
          >
            <Logo />
          </Link>
        </div>
        <nav aria-label="Main" className="flex-1 overflow-y-auto px-3 py-5">
          {/* Settings is in the account menu below. */}
          <NavLinks groups={groups.filter((group) => group.label !== 'Account')} />
        </nav>
        {user && (
          <div className="border-t p-3">
            <AccountMenu
              user={user}
              isDark={isDark}
              onToggleTheme={toggleTheme}
              onSignOut={() => setSignOutOpen(true)}
            />
          </div>
        )}
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center border-b glass-bar px-4 md:px-6">
          <Link to="/" className="flex rounded-lg py-1.5 lg:hidden" aria-label="Paydrop dashboard">
            <Logo />
          </Link>
          <Button
            variant="outline"
            className="ml-auto hidden lg:inline-flex"
            onClick={() => setQuickAddOpen(true)}
            icon={Plus}
          >
            Add expense
          </Button>
        </header>

        <main
          id="main"
          className="mx-auto w-full max-w-[1760px] flex-1 px-4 pb-28 pt-5 md:px-6 lg:pb-10 lg:pt-6"
        >
          <Outlet />
        </main>
      </div>

      <nav
        aria-label="Quick access"
        className="fixed inset-x-0 bottom-0 z-30 border-t glass-bar pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        <div className="flex h-16 items-center px-2">
          <TabLink to="/" label="Home" icon={LayoutDashboard} />
          <TabLink to="/expenses" label="Expenses" icon={Receipt} />
          <div className="flex flex-1 justify-center">
            <IconButton
              variant="default"
              size="icon-lg"
              icon={Plus}
              label="Add expense"
              onClick={() => setQuickAddOpen(true)}
            />
          </div>
          <TabLink to="/reports" label="Reports" icon={BarChart3} />
          <Button
            variant="bare"
            size="none"
            onClick={() => setMenuOpen(true)}
            className={cn(
              tabStyles,
              inMoreMenu ? 'text-accent-foreground' : 'text-muted-foreground',
            )}
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
            More
          </Button>
        </div>
      </nav>

      <Modal open={menuOpen} onClose={() => setMenuOpen(false)} title="More">
        <nav aria-label="All sections" className="-mx-3">
          <NavLinks groups={groups} onNavigate={() => setMenuOpen(false)} />
        </nav>
        <div className="mt-5 flex items-center justify-between gap-4 border-t pt-4">
          {user && (
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <Avatar name={user.name} />
              <Person user={user} />
            </div>
          )}
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setMenuOpen(false);
              setSignOutOpen(true);
            }}
            icon={LogOut}
          >
            Sign out
          </Button>
        </div>
      </Modal>

      <QuickAddSheet open={quickAddOpen} onClose={() => setQuickAddOpen(false)} />

      <ConfirmDialog
        open={signOutOpen}
        onClose={() => setSignOutOpen(false)}
        title="Sign out?"
        description="Your data stays saved in your account."
        confirmLabel="Sign out"
        loadingText="Signing out…"
        onConfirm={handleLogout}
      />
    </div>
  );
}
