import type { QueryClient } from '@tanstack/react-query';
import { reload } from '@/lib/api/reload';

/** Reloads every admin list after an account changes. */
export function refreshAdminData(queryClient: QueryClient) {
  for (const key of ['adminUsers', 'adminUserDetail', 'auditLogs']) {
    reload(queryClient, [key]);
  }
}
