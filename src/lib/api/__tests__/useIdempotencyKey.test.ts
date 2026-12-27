import { expect, it } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useIdempotencyKey } from '@/lib/api/useIdempotencyKey';

it('keeps the key for a retry and changes it for a different request', () => {
  const { result, rerender } = renderHook(() => useIdempotencyKey());
  const first = result.current({ amount: '10' });
  rerender();
  expect(result.current({ amount: '10' })).toBe(first);
  expect(result.current({ amount: '20' })).not.toBe(first);
});
