import type { QueryClient } from '@tanstack/react-query';

/** Everything worked out from budget entries, plus any lists the change also touched. */
export function refreshBudget(
  queryClient: QueryClient,
  userId: string | undefined,
  ...lists: Array<'buckets' | 'loans' | 'recurring' | 'sinkingFunds' | 'waitQueue'>
) {
  for (const key of ['dashboard', 'reports', ...lists]) {
    queryClient.invalidateQueries({ queryKey: [key, userId] });
  }
}
