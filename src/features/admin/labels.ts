import { AuditAction, RoleKey, UserStatus } from '@/domain';

export const ROLE_LABELS: Record<RoleKey, string> = {
  [RoleKey.USER]: 'User',
  [RoleKey.SUPER_ADMIN]: 'Super admin',
};

export const STATUS_LABELS: Record<UserStatus, string> = {
  [UserStatus.ACTIVE]: 'Active',
  [UserStatus.BLOCKED]: 'Blocked',
  [UserStatus.DELETED]: 'Deleted',
};

export const toOptions = <T extends string>(labels: Record<T, string>) =>
  (Object.keys(labels) as T[]).map((value) => ({ value, label: labels[value] }));

/** USER_SOFT_DELETED reads as "User soft deleted". */
export function actionLabel(action: AuditAction): string {
  const words = action.toLowerCase().replace(/_/g, ' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
}

export const TIMESTAMP: Intl.DateTimeFormatOptions = {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
};
