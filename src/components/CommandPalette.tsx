import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search,
  LayoutDashboard,
  Receipt,
  Repeat,
  Clock,
  PiggyBank,
  HandCoins,
  BarChart3,
  Settings,
  ShieldCheck,
  Plus,
  X,
} from 'lucide-react';
import { PermissionKey, can } from '@/domain';
import { useAuthStore } from '@/store/authStore';

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  onQuickAdd: () => void;
}

export function CommandPalette({ open, onClose, onQuickAdd }: CommandPaletteProps) {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const [query, setQuery] = useState('');

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape' && open) onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const commands = [
    {
      label: 'Quick add expense',
      hint: 'Action',
      icon: Plus,
      run: () => {
        onClose();
        onQuickAdd();
      },
    },
    { label: 'Dashboard', hint: 'Go to', icon: LayoutDashboard, run: () => navigate('/') },
    { label: 'Expenses', hint: 'Go to', icon: Receipt, run: () => navigate('/expenses') },
    { label: 'Recurring bills', hint: 'Go to', icon: Repeat, run: () => navigate('/recurring') },
    { label: 'Wait queue', hint: 'Go to', icon: Clock, run: () => navigate('/wait-queue') },
    { label: 'Sinking funds', hint: 'Go to', icon: PiggyBank, run: () => navigate('/sinking-funds') },
    { label: 'Loans', hint: 'Go to', icon: HandCoins, run: () => navigate('/loans') },
    { label: 'Reports', hint: 'Go to', icon: BarChart3, run: () => navigate('/reports') },
    { label: 'Settings', hint: 'Go to', icon: Settings, run: () => navigate('/settings') },
    ...(can(user, PermissionKey.ADMIN_ACCESS)
      ? [{ label: 'Admin Console', hint: 'Go to', icon: ShieldCheck, run: () => navigate('/admin') }]
      : []),
  ].filter((c) => c.label.toLowerCase().includes(query.trim().toLowerCase()));

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 backdrop-blur-sm p-4 pt-20"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Command palette"
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-border/80 bg-popover shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b px-4 py-3">
          <Search className="h-4 w-4 text-muted-foreground" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search pages or actions..."
            className="flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
          />
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-muted-foreground hover:bg-muted"
            aria-label="Close command palette"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="max-h-72 overflow-y-auto p-2 space-y-0.5">
          {commands.length === 0 ? (
            <div className="py-8 text-center text-sm text-muted-foreground">No matching commands.</div>
          ) : (
            commands.map((cmd) => (
              <button
                key={cmd.label}
                type="button"
                onClick={() => {
                  cmd.run();
                  setQuery('');
                  onClose();
                }}
                className="w-full flex items-center justify-between rounded-xl px-3 py-2.5 text-sm hover:bg-accent hover:text-accent-foreground transition-colors"
              >
                <span className="flex items-center gap-3 font-medium">
                  <cmd.icon className="h-4 w-4 text-muted-foreground" />
                  {cmd.label}
                </span>
                <span className="text-xs text-muted-foreground">{cmd.hint}</span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
