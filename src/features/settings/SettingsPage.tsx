import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Download, RefreshCw } from 'lucide-react';
import { apiClient } from '@/lib/api/client';
import { useAuthStore } from '@/store/authStore';

export function SettingsPage() {
  const user = useAuthStore((s) => s.user);
  const setUser = useAuthStore((s) => s.setUser);
  const [name, setName] = useState(user?.name ?? '');
  const [locale, setLocale] = useState(user?.locale ?? 'en-US');
  const [waitThreshold, setWaitThreshold] = useState(
    String((user?.waitThresholdMinor ?? 5000) / 100),
  );

  const { data: sessions = [] } = useQuery({
    queryKey: ['sessions', user?.id],
    queryFn: () => apiClient.listSessions(user!.id),
    enabled: Boolean(user),
  });

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    const updated = await apiClient.updateProfile(user.id, {
      name,
      currency: 'PKR',
      locale,
      waitThresholdMinor: Math.round(Number(waitThreshold) * 100),
    });
    setUser(updated);
    toast.success('Settings saved');
  }

  async function handleExportJson() {
    if (!user) return;
    const data = await apiClient.exportUserData(user.id);
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `payday-buckets-export-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Exported JSON');
  }

  function handleResetDemo() {
    apiClient.resetDemoData();
    toast.success('Demo data reloaded');
    window.location.reload();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Settings & profile</h1>
        <p className="text-sm text-muted-foreground">
          Manage your profile, locale, wait-queue threshold, and data export.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <form onSubmit={handleSave} className="lg:col-span-7 fintech-card p-6 space-y-4">
          <h2 className="font-semibold text-base">Profile & preferences</h2>
          <div className="space-y-1.5">
            <label className="text-sm font-medium">Name</label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-xl border bg-background px-3.5 py-2.5 text-sm"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-sm font-medium">Locale</label>
              <input
                value={locale}
                onChange={(e) => setLocale(e.target.value)}
                className="w-full rounded-xl border bg-background px-3.5 py-2.5 text-sm"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium">Wait threshold (PKR)</label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={waitThreshold}
                onChange={(e) => setWaitThreshold(e.target.value)}
                className="w-full rounded-xl border bg-background px-3.5 py-2.5 text-sm money"
              />
            </div>
          </div>
          <button
            type="submit"
            className="rounded-xl bg-primary text-primary-foreground px-5 py-2.5 text-sm font-semibold"
          >
            Save changes
          </button>
        </form>

        <div className="lg:col-span-5 space-y-5">
          <section className="fintech-card p-6 space-y-3">
            <h2 className="font-semibold text-base">Data & demo controls</h2>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={handleExportJson}
                className="inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-sm font-medium hover:bg-accent"
              >
                <Download className="h-4 w-4" /> Export JSON
              </button>
              <button
                type="button"
                onClick={handleResetDemo}
                className="inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-sm font-medium hover:bg-accent"
              >
                <RefreshCw className="h-4 w-4" /> Load demo data
              </button>
            </div>
            <p className="text-xs text-muted-foreground">
              Sample data is clearly labeled and stored only in your browser for Phase 1. Read our{' '}
              <Link to="/privacy" className="text-primary hover:underline">
                Privacy Policy
              </Link>
              .
            </p>
          </section>

          <section className="fintech-card p-6 space-y-3">
            <h2 className="font-semibold text-base">Active sessions</h2>
            {sessions.length === 0 ? (
              <p className="text-sm text-muted-foreground">No active sessions listed.</p>
            ) : (
              sessions.map((s) => (
                <div key={s.id} className="rounded-xl border p-3.5 text-sm flex justify-between">
                  <div>
                    <div className="font-medium">{s.device}</div>
                    <div className="text-xs text-muted-foreground">IP: {s.ipAddress}</div>
                  </div>
                  <span className="text-xs text-emerald-600 font-semibold">
                    {s.isCurrent ? 'Current' : 'Active'}
                  </span>
                </div>
              ))
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
