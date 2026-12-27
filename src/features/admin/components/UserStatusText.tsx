import { UserStatus } from '@/domain';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { STATUS_LABELS } from '@/features/admin/labels';

/** Account status in neutral text: green and red are kept for money. */
export function UserStatusText({ status }: { status: UserStatus }) {
  if (status === UserStatus.ACTIVE) return <span>{STATUS_LABELS[status]}</span>;
  return <StatusBadge tone="warning">{STATUS_LABELS[status]}</StatusBadge>;
}
