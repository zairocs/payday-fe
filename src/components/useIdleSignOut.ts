import { useEffect } from 'react';
import { toast } from 'sonner';
import { apiClient } from '@/lib/api/client';
import { tokenStore } from '@/lib/api/tokenStore';
import { env } from '@/lib/env';
import { useAuthStore } from '@/store/authStore';

const LIMIT_MS = env.VITE_IDLE_TIMEOUT_MINUTES * 60_000;
const CHECK_MS = 30_000;
/** Shared by every tab, because they share one session. */
const STORAGE_KEY = 'paydrop-last-active';
const ACTIVITY = ['pointerdown', 'keydown', 'scroll', 'focus'] as const;

/**
 * Signs out after a while without activity, so nobody finds the budget open on an unattended
 * screen. The server ends the session by itself soon after, even when no tab is open.
 */
export function useIdleSignOut(): void {
  const signedIn = useAuthStore((s) => s.user !== null);

  useEffect(() => {
    if (!signedIn) return;
    const idleFor = () => Date.now() - Number(localStorage.getItem(STORAGE_KEY));
    const stamp = () => localStorage.setItem(STORAGE_KEY, String(Date.now()));

    function signOut() {
      stop();
      // The server may be out of reach; this device forgets the person either way.
      apiClient
        .logout()
        .catch(() => undefined)
        .finally(() => tokenStore.clear());
      useAuthStore.getState().logout();
      toast.info(
        `You were signed out after ${env.VITE_IDLE_TIMEOUT_MINUTES} minutes without activity.`,
      );
    }
    function check() {
      if (idleFor() >= LIMIT_MS) signOut();
    }
    function onActivity() {
      const idle = idleFor();
      // Timers stop while a computer sleeps, so this can be the first to notice.
      if (idle >= LIMIT_MS) signOut();
      else if (idle > 1_000) stamp();
    }

    function stop() {
      clearInterval(timer);
      for (const event of ACTIVITY) window.removeEventListener(event, onActivity, options);
    }

    stamp();
    const options = { capture: true, passive: true };
    const timer = setInterval(check, CHECK_MS);
    for (const event of ACTIVITY) window.addEventListener(event, onActivity, options);
    return stop;
  }, [signedIn]);
}
