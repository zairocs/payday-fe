import { useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { Wallet } from 'lucide-react';
import { apiClient } from '@/lib/api/client';

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const res = await apiClient.forgotPassword(email);
    setSent(res.message);
    toast.success('Reset link sent (mock)');
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <div className="w-full max-w-md rounded-xl border bg-card p-6 shadow-sm space-y-6">
        <div className="flex flex-col items-center gap-2 text-center">
          <Wallet className="h-8 w-8 text-primary" />
          <h1 className="text-2xl font-bold tracking-tight">Reset password</h1>
          <p className="text-sm text-muted-foreground">
            Enter your email and we’ll send a reset link.
          </p>
        </div>

        {sent ? (
          <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm space-y-2">
            <p>{sent}</p>
            <Link to="/reset-password" className="text-primary font-medium hover:underline block">
              Continue to Reset Password →
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="fp-email" className="text-sm font-medium">
                Email
              </label>
              <input
                id="fp-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-lg border bg-background px-3 py-2 text-sm"
                placeholder="you@example.com"
              />
            </div>
            <button
              type="submit"
              className="w-full rounded-lg bg-primary text-primary-foreground py-2 text-sm font-medium hover:opacity-90"
            >
              Send reset link
            </button>
          </form>
        )}

        <p className="text-center text-sm text-muted-foreground">
          <Link to="/login" className="text-primary font-medium hover:underline">
            Back to sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
