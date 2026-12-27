import { useRef } from 'react';
import { createIdempotencyKey } from '@/lib/api/types';

/**
 * Gives the same request the same key, so a retry after a lost response is recognised as a
 * duplicate. Changing what is sent makes a new key.
 */
export function useIdempotencyKey(): (request: unknown) => string {
  const last = useRef<{ request: string; key: string } | null>(null);
  return (request) => {
    const text = JSON.stringify(request);
    if (last.current?.request !== text) {
      last.current = { request: text, key: createIdempotencyKey() };
    }
    return last.current.key;
  };
}
