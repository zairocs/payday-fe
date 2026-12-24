import type { QueryClient } from '@tanstack/react-query';

/** Reloads every admin list after an account changes. */
export function refreshAdminData(queryClient: QueryClient) {
  for (const key of ['adminUsers', 'adminUserDetail', 'auditLogs']) {
    queryClient.invalidateQueries({ queryKey: [key] });
  }
}
