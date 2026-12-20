/**
 * Short-lived access token kept strictly IN MEMORY (never localStorage or sessionStorage).
 * In Phase 2, refresh tokens are stored in httpOnly, Secure, SameSite=Strict cookies.
 */
let accessToken: string | null = null;

export const tokenStore = {
  get(): string | null {
    return accessToken;
  },
  set(token: string | null): void {
    accessToken = token;
  },
  clear(): void {
    accessToken = null;
  },
};
