import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Download } from 'lucide-react';
import { toast } from 'sonner';
import { apiClient } from '@/lib/api/client';
import { downloadFile } from '@/lib/download';
import { useAuthStore } from '@/store/authStore';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/shared/PageHeader';
import { PageSkeleton } from '@/components/shared/PageSkeleton';
import { Pagination } from '@/components/shared/Pagination';
import { usePageState } from '@/components/shared/usePagination';
import { Panel } from '@/components/shared/Panel';
import { EmptyState, ErrorState } from '@/components/shared/States';
import { AuditTable } from '@/features/admin/components/AuditTable';

export function AdminAuditLogPage() {
  const user = useAuthStore((s) => s.user);
  const paging = usePageState();
  const { data, isError, refetch } = useQuery({
    queryKey: ['auditLogs', paging.page, paging.pageSize],
    queryFn: () => apiClient.listAuditLogs({ page: paging.page, limit: paging.pageSize }),
    placeholderData: keepPreviousData,
  });

  if (isError) return <ErrorState title="The audit log didn’t load" onRetry={() => refetch()} />;
  if (!data) return <PageSkeleton label="Loading audit log" rows={8} />;

  async function exportCsv() {
    try {
      downloadFile(
        `audit-log-${new Date().toISOString().slice(0, 10)}.csv`,
        await apiClient.exportAuditLogs(),
        'text/csv;charset=utf-8;',
      );
    } catch {
      toast.error('The audit log wasn’t exported. Try again.');
    }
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
            disabled={data.total === 0}
            onClick={exportCsv}
            icon={Download}
          >
            Export CSV
          </Button>
        }
      />
      <Panel title={`${data.total} ${data.total === 1 ? 'entry' : 'entries'}`}>
        {data.total === 0 ? (
          <EmptyState
            title="Nothing logged yet"
            description="Admin and security actions will show here."
          />
        ) : (
          <>
            <AuditTable logs={data.items} locale={user?.locale ?? 'en-US'} paged />
            <Pagination {...paging} label="Audit log" total={data.total} />
          </>
        )}
      </Panel>
    </div>
  );
}
