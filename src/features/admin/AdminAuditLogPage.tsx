import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Download } from 'lucide-react';
import { apiClient } from '@/lib/api/client';

export function AdminAuditLogPage() {
  const { data: logs = [] } = useQuery({
    queryKey: ['auditLogs'],
    queryFn: () => apiClient.listAuditLogs(),
  });

  function exportCsv() {
    const header = ['timestamp', 'action', 'actorEmail', 'targetEmail', 'reason', 'ipAddress'];
    const rows = logs.map((l) =>
      [l.createdAt, l.action, l.actorEmail, l.targetEmail ?? '', l.reason ?? '', l.ipAddress]
        .map((v) => `"${String(v).replace(/"/g, '""')}"`)
        .join(','),
    );
    const csv = [header.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `audit-log-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Audit log</h1>
          <p className="text-sm text-muted-foreground">
            Append-only log of admin and security actions.
          </p>
        </div>
        <div className="flex gap-2">
          <Link to="/admin/users" className="rounded-lg border px-3 py-1.5 text-sm hover:bg-accent">
            Users
          </Link>
          <button
            type="button"
            onClick={exportCsv}
            className="inline-flex items-center gap-2 rounded-lg bg-primary text-primary-foreground px-3 py-1.5 text-sm font-medium"
          >
            <Download className="h-4 w-4" /> Export CSV
          </button>
        </div>
      </div>

      <div className="rounded-xl border bg-card overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="border-b bg-muted/40 text-xs uppercase text-muted-foreground">
            <tr>
              <th className="p-3">Time (UTC)</th>
              <th className="p-3">Action</th>
              <th className="p-3">Actor</th>
              <th className="p-3">Target</th>
              <th className="p-3">Reason</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {logs.map((l) => (
              <tr key={l.id}>
                <td className="p-3 text-xs text-muted-foreground whitespace-nowrap">
                  {l.createdAt.slice(0, 19)}
                </td>
                <td className="p-3 font-medium">{l.action}</td>
                <td className="p-3">{l.actorEmail}</td>
                <td className="p-3">{l.targetEmail ?? '—'}</td>
                <td className="p-3 text-muted-foreground">{l.reason ?? '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
