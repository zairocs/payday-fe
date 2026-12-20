import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { ShieldAlert } from 'lucide-react';
import { apiClient } from '@/lib/api/client';
import { useAuthStore } from '@/store/authStore';

export function AdminUserDetailPage() {
  const { userId } = useParams<{ userId: string }>();
  const actor = useAuthStore((s) => s.user);
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [supportReason, setSupportReason] = useState('');
  const [supportActiveUntil, setSupportActiveUntil] = useState<string | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState('');

  const { data } = useQuery({
    queryKey: ['adminUserDetail', userId],
    queryFn: () => apiClient.getAdminUserDetail(userId!),
    enabled: Boolean(userId),
  });

  const supportMutation = useMutation({
    mutationFn: () => apiClient.startSupportAccess(actor!, userId!, supportReason),
    onSuccess: (grant) => {
      setSupportActiveUntil(grant.expiresAt);
      setSupportReason('');
      toast.success('Support access started (read-only, 30 min)');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: () => apiClient.softDeleteUser(actor!, userId!, 'Soft deleted by admin'),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['adminUsers'] });
      toast.success('User soft-deleted (30-day grace period)');
      navigate('/admin/users');
    },
    onError: (err: Error) => toast.error(err.message),
  });

  if (!data) {
    return <div className="text-sm text-muted-foreground">Loading user...</div>;
  }

  const { user, counts, activity } = data;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{user.name}</h1>
          <p className="text-sm text-muted-foreground">
            {user.email} · {user.roleKey} · {user.status}
          </p>
        </div>
        <Link to="/admin/users" className="rounded-lg border px-3 py-1.5 text-sm hover:bg-accent">
          ← Back to Users
        </Link>
      </div>

      {supportActiveUntil && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 flex items-center gap-3 text-sm">
          <ShieldAlert className="h-5 w-5 text-amber-600" />
          <div>
            <strong>Support access active (read-only).</strong> Expires at{' '}
            {supportActiveUntil.slice(11, 19)} UTC. Action recorded in audit log.
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {[
          ['Buckets', counts.buckets],
          ['Expenses', counts.expenses],
          ['Loans', counts.loans],
          ['Sinking Funds', counts.sinkingFunds],
        ].map(([label, value]) => (
          <div key={String(label)} className="rounded-xl border bg-card p-4">
            <div className="text-xs text-muted-foreground">{label}</div>
            <div className="text-2xl font-bold">{value}</div>
          </div>
        ))}
      </div>

      <section className="rounded-xl border bg-card p-5 space-y-3">
        <h2 className="font-semibold">Support access (read-only)</h2>
        <p className="text-xs text-muted-foreground">
          Financial amounts are hidden by default. Enter a written reason to start a logged 30-minute
          read-only session.
        </p>
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            value={supportReason}
            onChange={(e) => setSupportReason(e.target.value)}
            placeholder="Ticket #1234: user asked for help checking bucket total"
            className="flex-1 rounded-lg border bg-background px-3 py-2 text-sm"
          />
          <button
            type="button"
            disabled={supportReason.trim().length < 5}
            onClick={() => supportMutation.mutate()}
            className="rounded-lg bg-amber-600 text-white px-4 py-2 text-sm font-medium disabled:opacity-40"
          >
            Start support access
          </button>
        </div>
      </section>

      {actor?.id !== user.id && !user.deletedAt && (
        <section className="rounded-xl border border-destructive/30 bg-card p-5 space-y-3">
          <h2 className="font-semibold text-destructive">Soft delete user</h2>
          <p className="text-xs text-muted-foreground">
            Type <strong>{user.email}</strong> to confirm soft deletion (30-day grace period).
          </p>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              value={deleteConfirm}
              onChange={(e) => setDeleteConfirm(e.target.value)}
              placeholder={user.email}
              className="flex-1 rounded-lg border bg-background px-3 py-2 text-sm"
            />
            <button
              type="button"
              disabled={deleteConfirm !== user.email}
              onClick={() => deleteMutation.mutate()}
              className="rounded-lg bg-destructive text-destructive-foreground px-4 py-2 text-sm font-medium disabled:opacity-40"
            >
              Soft delete
            </button>
          </div>
        </section>
      )}

      <section className="rounded-xl border bg-card p-5 space-y-3">
        <h2 className="font-semibold">Recent activity</h2>
        {activity.length === 0 ? (
          <p className="text-sm text-muted-foreground">No activity recorded.</p>
        ) : (
          <ul className="space-y-2 text-sm">
            {activity.slice(0, 20).map((a) => (
              <li key={a.id} className="flex justify-between border-b pb-2 last:border-0">
                <span>
                  <strong>{a.action}</strong> {a.reason ? `— ${a.reason}` : ''}
                </span>
                <span className="text-xs text-muted-foreground">{a.createdAt.slice(0, 19)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
