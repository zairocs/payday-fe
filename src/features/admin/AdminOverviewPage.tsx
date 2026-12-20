import { useQuery } from '@tanstack/react-query';
import { ShieldCheck } from 'lucide-react';
import { apiClient } from '@/lib/api/client';

export function AdminOverviewPage() {
  const usersQuery = useQuery({
    queryKey: ['admin-users'],
    queryFn: () => apiClient.listAdminUsers({ page: 1, limit: 20 }),
  });

  const auditQuery = useQuery({
    queryKey: ['admin-audit-logs'],
    queryFn: () => apiClient.listAuditLogs(),
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
        <ShieldCheck className="h-6 w-6 text-primary" />
        <h1 className="text-2xl font-bold tracking-tight">Admin Panel</h1>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-xl border bg-card p-4">
          <div className="text-xs text-muted-foreground">Total users</div>
          <div className="text-2xl font-bold mt-1">{usersQuery.data?.total ?? 0}</div>
        </div>
        <div className="rounded-xl border bg-card p-4">
          <div className="text-xs text-muted-foreground">Audit events</div>
          <div className="text-2xl font-bold mt-1">{auditQuery.data?.length ?? 0}</div>
        </div>
        <div className="rounded-xl border bg-card p-4">
          <div className="text-xs text-muted-foreground">Financial data access</div>
          <div className="text-sm font-medium mt-2">Disabled (Support Access required)</div>
        </div>
      </div>

      <div className="rounded-xl border bg-card overflow-x-auto">
        <div className="p-4 border-b font-semibold text-sm">Users</div>
        <table className="w-full text-sm">
          <thead className="border-b bg-muted/50 text-left text-xs text-muted-foreground">
            <tr>
              <th className="p-3">Name</th>
              <th className="p-3">Email</th>
              <th className="p-3">Role</th>
              <th className="p-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {usersQuery.data?.items.map((u) => (
              <tr key={u.id}>
                <td className="p-3 font-medium">{u.name}</td>
                <td className="p-3 text-muted-foreground">{u.email}</td>
                <td className="p-3">{u.roleKey}</td>
                <td className="p-3">{u.status}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
