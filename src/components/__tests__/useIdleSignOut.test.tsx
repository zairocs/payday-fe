import { beforeEach, expect, it, vi } from 'vitest';
import { act, fireEvent, renderHook } from '@testing-library/react';
import { apiClient } from '@/lib/api/client';
import { useAuthStore } from '@/store/authStore';
import { user } from '@/test/fixtures';
import { useIdleSignOut } from '@/components/useIdleSignOut';

const MINUTE = 60_000;
const logout = vi.spyOn(apiClient, 'logout');
const pass = (minutes: number) => act(() => vi.advanceTimersByTimeAsync(minutes * MINUTE));
const signedIn = () => useAuthStore.getState().user !== null;

beforeEach(() => {
  vi.useFakeTimers({ now: new Date('2026-12-20T10:00:00Z') });
  logout.mockReset().mockResolvedValue();
  localStorage.clear();
  useAuthStore.setState({ user });
  const { unmount } = renderHook(() => useIdleSignOut());
  return () => {
    unmount();
    vi.useRealTimers();
  };
});

it('signs out after 30 minutes without activity', async () => {
  await pass(29);
  expect(signedIn()).toBe(true);
  await pass(2);
  expect(signedIn()).toBe(false);
  expect(logout).toHaveBeenCalledOnce();
});

it('waits again after any activity', async () => {
  await pass(20);
  fireEvent.keyDown(window, { key: 'a' });
  await pass(20);
  expect(signedIn()).toBe(true);
  await pass(11);
  expect(signedIn()).toBe(false);
});

it('stays signed in while another tab is in use', async () => {
  await pass(20);
  localStorage.setItem('paydrop-last-active', String(Date.now()));
  await pass(20);
  expect(signedIn()).toBe(true);
});

it('signs out on the first touch after the computer slept, instead of carrying on', async () => {
  // Asleep, the clock moves on but timers don't run.
  vi.setSystemTime(Date.now() + 24 * 60 * MINUTE);
  await act(async () => void fireEvent.pointerDown(window));
  expect(signedIn()).toBe(false);
});

it('signs out here even when the server can’t be reached', async () => {
  logout.mockRejectedValue(new Error('Offline'));
  await pass(31);
  expect(signedIn()).toBe(false);
});
