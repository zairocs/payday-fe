import type { AuditLogEntry } from '@/domain';
import { formatDate } from '@/lib/date';
import { DataTable, PlainTable, type Column } from '@/components/shared/DataTable';
import { TIMESTAMP, actionLabel } from '@/features/admin/labels';

interface AuditTableProps {
  logs: AuditLogEntry[];
  locale: string;
  /** These are already one page, with its own page buttons. */
  paged?: boolean;
}

export function AuditTable({ logs, locale, paged }: AuditTableProps) {
  const time = (log: AuditLogEntry) => formatDate(log.createdAt, locale, TIMESTAMP);
  const columns: Column<AuditLogEntry>[] = [
    { header: 'Time (UTC)', className: 'whitespace-nowrap text-muted-foreground', cell: time },
    {
      header: 'Action',
      cell: (log) => <span className="font-medium">{actionLabel(log.action)}</span>,
    },
    { header: 'Done by', className: 'break-all', cell: (log) => log.actorEmail },
    { header: 'Account', className: 'break-all', cell: (log) => log.targetEmail ?? 'None' },
    {
      header: 'Reason',
      className: 'break-words text-muted-foreground',
      cell: (log) => log.reason ?? 'None given',
    },
  ];
  const Table = paged ? PlainTable : DataTable;
  return (
    <Table
      label="Audit log"
      columns={columns}
      rows={logs}
      rowKey={(log) => log.id}
      card={(log) => (
        <div className="space-y-0.5 text-sm">
          <p className="text-base font-medium">{actionLabel(log.action)}</p>
          <p className="text-muted-foreground">{time(log)} UTC</p>
          <p className="break-all">By {log.actorEmail}</p>
          {log.targetEmail && <p className="break-all">Account: {log.targetEmail}</p>}
          {log.reason && <p className="break-words text-muted-foreground">{log.reason}</p>}
        </div>
      )}
    />
  );
}
