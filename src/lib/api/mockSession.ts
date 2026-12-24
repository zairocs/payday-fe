/**
 * MOCK AUTH ONLY: remembers which account is signed in, so a refresh keeps it. It stands in for the
 * httpOnly refresh cookie in PHASE2.md and proves nothing about who is asking, so remove it when the
 * real backend arrives. Only the account id is stored, never a password or token.
 */
const SESSION_KEY = 'paydrop_mock_session';

export const mockSession = {
  get(): string | null {
    try {
      return localStorage.getItem(SESSION_KEY);
    } catch {
      return null;
    }
  },
  set(userId: string): void {
    try {
      localStorage.setItem(SESSION_KEY, userId);
    } catch {
      // Storage is blocked or full: the sign-in just won't survive a refresh.
    }
  },
  clear(): void {
    try {
      localStorage.removeItem(SESSION_KEY);
    } catch {
      // Nothing was stored.
    }
  },
};
