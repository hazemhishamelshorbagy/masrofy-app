import { type ApiError, tokenPairSchema } from '@masrofy/shared';

import { useAuthStore } from '@/store/auth-store';

import { config } from './config';
import { secureStorage } from './secure-storage';

/** Error with the API's code (e.g. INVALID_CREDENTIALS) so screens can show the right message. */
export class ApiRequestError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = 'ApiRequestError';
  }
}

type RequestOptions = { method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'; body?: unknown; auth?: boolean };

async function rawRequest(path: string, { method = 'GET', body, auth = true }: RequestOptions) {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const token = useAuthStore.getState().accessToken;
  if (auth && token) headers.Authorization = `Bearer ${token}`;

  try {
    return await fetch(`${config.apiUrl}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiRequestError(0, 'NETWORK_ERROR', 'Network request failed');
  }
}

async function toError(res: Response): Promise<ApiRequestError> {
  const data = (await res.json().catch(() => null)) as ApiError | null;
  return new ApiRequestError(res.status, data?.error.code ?? 'UNKNOWN', data?.error.message ?? res.statusText);
}

let refreshing: Promise<boolean> | null = null;

/** Get a new access token with the saved refresh token. Runs once even if many requests ask at the same time. */
export function refreshSession(): Promise<boolean> {
  refreshing ??= (async () => {
    try {
      const refreshToken = await secureStorage.getRefreshToken();
      if (!refreshToken) return false;
      const res = await rawRequest('/auth/refresh', { method: 'POST', body: { refreshToken }, auth: false });
      if (!res.ok) {
        await secureStorage.clear();
        return false;
      }
      const tokens = tokenPairSchema.parse(await res.json());
      await secureStorage.setRefreshToken(tokens.refreshToken);
      useAuthStore.getState().setAccessToken(tokens.accessToken);
      return true;
    } catch {
      return false;
    } finally {
      refreshing = null;
    }
  })();
  return refreshing;
}

/** Send the request; if the access token expired (401), refresh once and send it again. */
async function send(path: string, options: RequestOptions): Promise<Response> {
  let res = await rawRequest(path, options);

  if (res.status === 401 && options.auth !== false) {
    if (await refreshSession()) {
      res = await rawRequest(path, options);
    } else {
      useAuthStore.getState().setSignedOut();
    }
  }

  if (!res.ok) throw await toError(res);
  return res;
}

/** Call the API and read its JSON answer. */
export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const res = await send(path, options);
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

/** Call the API and read the answer as plain text (e.g. a CSV export). */
export async function apiRequestText(path: string, options: RequestOptions = {}): Promise<string> {
  return (await send(path, options)).text();
}
