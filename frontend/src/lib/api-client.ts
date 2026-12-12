import type { SessionManager } from '../features/auth/session';
import { AuthErrorCode } from '../features/auth/types';
import { ApiError, httpRequest, type FetchLike, type HttpRequestInit } from './http';

export interface ApiRequestOptions extends HttpRequestInit {
  /** Attach the access token and refresh it on expiry. Default: true. */
  auth?: boolean;
}

export interface ApiClient {
  request<T>(path: string, options?: ApiRequestOptions): Promise<T>;
  get<T>(path: string, options?: ApiRequestOptions): Promise<T>;
  post<T>(path: string, body?: unknown, options?: ApiRequestOptions): Promise<T>;
}

const RECOVERABLE_AUTH_CODES = new Set<string>([
  AuthErrorCode.AccessTokenExpired,
  AuthErrorCode.AccessTokenInvalid,
  AuthErrorCode.AuthenticationRequired,
]);

/**
 * Reusable API client. For authenticated requests it attaches the in-memory
 * access token and, on a 401 caused by an expired/invalid token, performs a
 * single (shared) refresh and retries the request once.
 */
export function createApiClient(config: {
  baseUrl: string;
  session: SessionManager;
  fetch: FetchLike;
}): ApiClient {
  const { baseUrl, session } = config;

  const send = <T>(path: string, options: ApiRequestOptions, accessToken: string | null) =>
    httpRequest<T>(config.fetch, `${baseUrl}${path}`, {
      ...options,
      headers: {
        ...options.headers,
        ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      },
    });

  async function request<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
    const useAuth = options.auth !== false;
    if (!useAuth) return send<T>(path, options, null);

    let token = session.getAccessToken();
    if (!token) {
      // No token yet (e.g. first call after a reload): try to obtain one.
      token = (await session.refresh())?.accessToken ?? null;
      if (!token)
        throw new ApiError(
          401,
          AuthErrorCode.AuthenticationRequired,
          'Please sign in to continue.',
        );
    }

    try {
      return await send<T>(path, options, token);
    } catch (error) {
      if (
        !(error instanceof ApiError) ||
        error.status !== 401 ||
        !RECOVERABLE_AUTH_CODES.has(error.code)
      ) {
        throw error;
      }
      const refreshed = await session.refresh();
      if (!refreshed) throw error;
      return send<T>(path, options, refreshed.accessToken);
    }
  }

  return {
    request,
    get: (path, options) => request(path, { ...options, method: 'GET' }),
    post: (path, body, options) => request(path, { ...options, method: 'POST', body }),
  };
}
