import type { User } from '@/domain';
import { env } from '@/lib/env';
import { useAuthStore } from '@/store/authStore';
import { tokenStore } from './tokenStore';
import { ApiError, ProblemDetailsSchema } from './types';

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

interface RequestOptions {
  body?: unknown;
  query?: Record<string, string | number | boolean | undefined>;
  /** Lets the server recognise a retry of the same change. */
  idempotencyKey?: string;
  /** For replies that aren't JSON, such as a CSV file. */
  asText?: boolean;
}

export interface SignedIn {
  accessToken: string;
  user: User;
}

/**
 * Calls the API as the signed-in person. An expired access token is renewed once, unseen. When it
 * can't be, the session is over and the person is signed out.
 */
export async function request<T>(
  method: Method,
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  const token = tokenStore.get();
  let res = await send(method, path, options);
  if (res.status === 401 && !path.startsWith('/auth/')) {
    // Another request may have renewed it already.
    if (tokenStore.get() === token) await refreshSession();
    if (tokenStore.get()) res = await send(method, path, options);
    if (res.status === 401) {
      tokenStore.clear();
      useAuthStore.getState().logout();
    }
  }
  if (!res.ok) throw await toApiError(res);
  if (res.status === 204) return undefined as T;
  return (options.asText ? res.text() : res.json()) as Promise<T>;
}

let refreshing: Promise<User | null> | null = null;

/** Renews the access token with the refresh cookie. Null when nobody is signed in. */
export function refreshSession(): Promise<User | null> {
  refreshing ??= renew().finally(() => {
    refreshing = null;
  });
  return refreshing;
}

async function renew(): Promise<User | null> {
  const res = await send('POST', '/auth/refresh', {});
  if (res.status === 401) {
    tokenStore.clear();
    return null;
  }
  if (!res.ok) throw await toApiError(res);
  const { accessToken, user } = (await res.json()) as SignedIn;
  tokenStore.set(accessToken);
  return user;
}

async function send(method: Method, path: string, options: RequestOptions): Promise<Response> {
  const { body, query = {}, idempotencyKey } = options;
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== '') params.set(key, String(value));
  }
  const search = params.size > 0 ? `?${params}` : '';
  const token = tokenStore.get();
  try {
    return await fetch(`${env.VITE_API_BASE_URL}${path}${search}`, {
      method,
      credentials: 'include',
      headers: {
        ...(body !== undefined && { 'Content-Type': 'application/json' }),
        ...(token && { Authorization: `Bearer ${token}` }),
        ...(idempotencyKey && { 'Idempotency-Key': idempotencyKey }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError({
      title: 'Paydrop can’t be reached. Check your connection, then try again.',
      type: 'about:blank',
      status: 0,
    });
  }
}

async function toApiError(res: Response): Promise<ApiError> {
  const problem = ProblemDetailsSchema.safeParse(await res.json().catch(() => null));
  return new ApiError(
    problem.success
      ? problem.data
      : {
          title: 'Something went wrong on our side. Try again.',
          type: 'about:blank',
          status: res.status,
        },
  );
}
