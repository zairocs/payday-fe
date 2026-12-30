import type { QueryClient, QueryKey } from '@tanstack/react-query';

/**
 * Drops saved data and loads it again. Use it after a save, so pages show their skeleton until the
 * new figures arrive. `invalidateQueries` would leave the old ones on screen.
 */
export function reload(queryClient: QueryClient, queryKey: QueryKey) {
  void queryClient.resetQueries({ queryKey });
}
