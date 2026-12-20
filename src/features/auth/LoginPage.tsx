import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { Wallet, ShieldCheck, ArrowRight, Sparkles } from 'lucide-react';
import { apiClient } from '@/lib/api/client';
import { useAuthStore } from '@/store/authStore';

export function LoginPage() {
  const navigate = useNavigate();
  const setUser = useAuthStore((s) => s.setUser);
  const [email, setEmail] = useState('user@payday.demo');
  const [password, setPassword] = useState('demo1234');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const { user } = await apiClient.login(email, password);
      setUser(user);
      toast.success(`Welcome back, ${user.name}`);
      navigate('/');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Sign in failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-2 bg-background text-foreground">
      {/* Branded Visual Side Panel */}
      <div className="hidden lg:flex flex-col justify-between p-12 bg-gradient-to-br from-primary via-teal-800 to-slate-950 text-white relative overflow-hidden">
        <div className="pointer-events-none absolute -top-24 -right-24 h-80 w-80 rounded-full bg-white/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -left-24 h-80 w-80 rounded-full bg-teal-400/20 blur-3xl" />

        <div className="flex items-center gap-3 z-10">
          <div className="h-10 w-10 rounded-2xl bg-white/15 backdrop-blur flex items-center justify-center">
            <Wallet className="h-5 w-5" />
          </div>
          <span className="text-xl font-bold tracking-tight">Paydrop</span>
        </div>

        <div className="space-y-6 max-w-md z-10">
          <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3.5 py-1.5 text-xs font-medium backdrop-blur">
            <Sparkles className="h-3.5 w-3.5" />
            Budget by payday, not calendar month
          </div>
          <h2 className="text-4xl font-extrabold leading-tight tracking-tight">
            Know exactly what is safe to spend today.
          </h2>
          <p className="text-white/80 text-base leading-relaxed">
            Split every paycheck into locked savings and flexible spend buckets. Calm clarity for
            bills, sinking funds, loans, and intentional buying.
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs text-white/70 z-10">
          <ShieldCheck className="h-4 w-4 shrink-0" />
          Phase 1 frontend mock — real auth & database arrive in Phase 2.
        </div>
      </div>

      {/* Form Panel */}
      <div className="flex items-center justify-center p-6 md:p-12 bg-background">
        <div className="w-full max-w-md fintech-card p-8 space-y-6">
          <div className="space-y-2">
            <div className="lg:hidden flex items-center gap-2 mb-2">
              <div className="h-9 w-9 rounded-xl bg-primary text-primary-foreground flex items-center justify-center">
                <Wallet className="h-5 w-5" />
              </div>
              <span className="font-bold text-lg tracking-tight">Paydrop</span>
            </div>
            <h1 className="text-3xl font-extrabold tracking-tight text-foreground">Sign in</h1>
            <p className="text-sm text-muted-foreground">
              Enter your email and password to open your payday workspace.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="email" className="text-sm font-medium text-foreground">
                Email
              </label>
              <input
                id="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-xl border border-input bg-background px-4 py-2.5 text-sm text-foreground placeholder:text-muted-foreground outline-none focus:ring-2 focus:ring-ring"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label htmlFor="password" className="text-sm font-medium text-foreground">
                  Password
                </label>
                <Link
                  to="/forgot-password"
                  className="text-xs font-medium text-primary hover:underline"
                >
                  Forgot password?
                </Link>
              </div>
              <input
                id="password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl border border-input bg-background px-4 py-2.5 text-sm text-foreground placeholder:text-muted-foreground outline-none focus:ring-2 focus:ring-ring"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-primary text-primary-foreground py-3 text-sm font-semibold hover:opacity-95 disabled:opacity-50 transition-opacity shadow-sm"
            >
              {loading ? 'Signing in...' : 'Sign in'}
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          <div className="rounded-xl border border-border/80 bg-muted/40 p-4 space-y-2.5 text-xs">
            <div className="font-semibold text-muted-foreground uppercase tracking-wider">
              Demo accounts (mock)
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setEmail('user@payday.demo')}
                className={`flex-1 rounded-xl border py-2 font-medium transition-colors ${
                  email === 'user@payday.demo'
                    ? 'bg-primary-soft text-primary border-primary/40'
                    : 'bg-background text-foreground border-border hover:bg-muted'
                }`}
              >
                Demo User
              </button>
              <button
                type="button"
                onClick={() => setEmail('admin@payday.demo')}
                className={`flex-1 rounded-xl border py-2 font-medium transition-colors ${
                  email === 'admin@payday.demo'
                    ? 'bg-primary-soft text-primary border-primary/40'
                    : 'bg-background text-foreground border-border hover:bg-muted'
                }`}
              >
                Demo Super Admin
              </button>
            </div>
          </div>

          <p className="text-center text-sm text-muted-foreground">
            New to Paydrop?{' '}
            <Link to="/register" className="text-primary font-semibold hover:underline">
              Create an account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
