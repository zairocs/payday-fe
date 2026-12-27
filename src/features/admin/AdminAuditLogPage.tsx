import { useQuery } from '@tanstack/react-query';
import { Download } from 'lucide-react';
import { apiClient } from '@/lib/api/client';
import { downloadFile } from '@/lib/download';
import { useAuthStore } from '@/store/authStore';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/shared/PageHeader';
import { PageSkeleton } from '@/components/shared/PageSkeleton';
import { Panel } from '@/components/shared/Panel';
import { EmptyState, ErrorState } from '@/components/shared/States';
import { AuditTable } from '@/features/admin/components/AuditTable';

export function AdminAuditLogPage() {
  const user = useAuthStore((s) => s.user);
  const {
    data: logs,
    isError,
    refetch,
  } = useQuery({ queryKey: ['auditLogs'], queryFn: () => apiClient.listAuditLogs() });

  if (isError) return <ErrorState title="The audit log didn’t load" onRetry={() => refetch()} />;
  if (!logs) return <PageSkeleton label="Loading audit log" rows={8} />;

  function exportCsv() {
    const header = ['timestamp', 'action', 'actorEmail', 'targetEmail', 'reason', 'ipAddress'];
    const rows = logs!.map((l) =>
      [l.createdAt, l.action, l.actorEmail, l.targetEmail ?? '', l.reason ?? '', l.ipAddress]
        .map((v) => `"${String(v).replace(/"/g, '""')}"`)
        .join(','),
    );
    downloadFile(
      `audit-log-${new Date().toISOString().slice(0, 10)}.csv`,
      [header.join(','), ...rows].join('\n'),
      'text/csv;charset=utf-8;',
    );
  }

  return (
    <div className="space-y-4 md:space-y-5">
      <PageHeader
        title="Audit log"
        description="Every admin and security action. Entries can’t be changed."
        action={
          <Button
            variant="outline"
            fullWidth="mobile"
            disabled={logs.length === 0}
            onClick={exportCsv}
            icon={Download}
          >
            Export CSV
          </Button>
        }
      />
      <Panel title={`${logs.length} ${logs.length === 1 ? 'entry' : 'entries'}`}>
        {logs.length === 0 ? (
          <EmptyState
            title="Nothing logged yet"
            description="Admin and security actions will show here."
          />
        ) : (
          <AuditTable logs={logs} locale={user?.locale ?? 'en-US'} />
        )}
      </Panel>
    </div>
  );
}
