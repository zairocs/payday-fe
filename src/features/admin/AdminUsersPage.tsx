import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { RoleKey, UserStatus } from '@/domain';
import { apiClient } from '@/lib/api/client';
import { useAuthStore } from '@/store/authStore';

export function AdminUsersPage() {
  const actor = useAuthStore((s) => s.user);
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('ALL');
  const [includeDeleted, setIncludeDeleted] = useState(false);
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newRole, setNewRole] = useState<RoleKey>(RoleKey.USER);

  const { data } = useQuery({
    queryKey: ['adminUsers', search, status, includeDeleted],
    queryFn: () =>
      apiClient.listAdminUsers({ page: 1, limit: 50, search, status, includeDeleted }),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      apiClient.createAdminUser(actor!, { name: newName, email: newEmail, roleKey: newRole }),
    onSuccess: () => {
      setNewName('');
      setNewEmail('');
      queryClient.invalidateQueries({ queryKey: ['adminUsers'] });
      toast.success('User invited (mock)');
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const blockMutation = useMutation({
    mutationFn: ({ id, blocked }: { id: string; blocked: boolean }) =>
      apiClient.setUserBlocked(actor!, id, blocked, blocked ? 'Suspended by admin' : 'Unblocked by admin'),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['adminUsers'] });
      toast.success('User status updated');
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const restoreMutation = useMutation({
    mutationFn: (id: string) => apiClient.restoreUser(actor!, id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['adminUsers'] });
      toast.success('User restored');
    },
  });

  const users = data?.items ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Users</h1>
          <p className="text-sm text-muted-foreground">
            Manage accounts, status, and soft-deleted restorations.
          </p>
        </div>
        <div className="flex gap-2">
          <Link to="/admin" className="rounded-lg border px-3 py-1.5 text-sm hover:bg-accent">
            Overview
          </Link>
          <Link to="/admin/audit" className="rounded-lg border px-3 py-1.5 text-sm hover:bg-accent">
            Audit Log
          </Link>
        </div>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!newName.trim() || !newEmail.trim()) return;
          createMutation.mutate();
        }}
        className="rounded-xl border bg-card p-4 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
      >
        <input
          required
          placeholder="Name"
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          className="rounded-lg border bg-background px-3 py-2 text-sm"
        />
        <input
          required
          type="email"
          placeholder="Email"
          value={newEmail}
          onChange={(e) => setNewEmail(e.target.value)}
          className="rounded-lg border bg-background px-3 py-2 text-sm"
        />
        <select
          value={newRole}
          onChange={(e) => setNewRole(e.target.value as RoleKey)}
          className="rounded-lg border bg-background px-3 py-2 text-sm"
        >
          <option value={RoleKey.USER}>USER</option>
          <option value={RoleKey.SUPER_ADMIN}>SUPER_ADMIN</option>
        </select>
        <button
          type="submit"
          className="rounded-lg bg-primary text-primary-foreground px-4 py-2 text-sm font-medium"
        >
          Invite user
        </button>
      </form>

      <div className="flex flex-wrap gap-3 items-center">
        <input
          placeholder="Search name or email..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="rounded-lg border bg-background px-3 py-1.5 text-sm w-64"
        />
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="rounded-lg border bg-background px-3 py-1.5 text-sm"
        >
          <option value="ALL">All statuses</option>
          <option value={UserStatus.ACTIVE}>ACTIVE</option>
          <option value={UserStatus.BLOCKED}>BLOCKED</option>
          <option value={UserStatus.DELETED}>DELETED</option>
        </select>
        <label className="inline-flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={includeDeleted}
            onChange={(e) => setIncludeDeleted(e.target.checked)}
          />
          Show deleted
        </label>
      </div>

      <div className="rounded-xl border bg-card overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="border-b bg-muted/40 text-xs uppercase text-muted-foreground">
            <tr>
              <th className="p-3">User</th>
              <th className="p-3">Role</th>
              <th className="p-3">Status</th>
              <th className="p-3">Created</th>
              <th className="p-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {users.map((u) => (
              <tr key={u.id}>
                <td className="p-3">
                  <Link to={`/admin/users/${u.id}`} className="font-medium text-primary hover:underline">
                    {u.name}
                  </Link>
                  <div className="text-xs text-muted-foreground">{u.email}</div>
                </td>
                <td className="p-3">{u.roleKey}</td>
                <td className="p-3">{u.status}</td>
                <td className="p-3 text-xs text-muted-foreground">{u.createdAt.slice(0, 10)}</td>
                <td className="p-3 text-right space-x-2">
                  {u.deletedAt ? (
                    <button
                      type="button"
                      onClick={() => restoreMutation.mutate(u.id)}
                      className="rounded border px-2.5 py-1 text-xs hover:bg-accent"
                    >
                      Restore
                    </button>
                  ) : u.id !== actor?.id ? (
                    <button
                      type="button"
                      onClick={() =>
                        blockMutation.mutate({ id: u.id, blocked: u.status !== UserStatus.BLOCKED })
                      }
                      className="rounded border px-2.5 py-1 text-xs hover:bg-accent"
                    >
                      {u.status === UserStatus.BLOCKED ? 'Unblock' : 'Block'}
                    </button>
                  ) : (
                    <span className="text-xs text-muted-foreground">You</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
