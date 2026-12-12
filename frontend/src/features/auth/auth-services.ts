import { createApiClient, type ApiClient } from '../../lib/api-client';
import { httpRequest, type FetchLike } from '../../lib/http';
import { env } from '../../config/env';
import { SessionManager, type CrossTabLock } from './session';
import type { AuthPayload, AuthUser, LoginInput, RegisterInput } from './types';

export interface AuthApi {
  register(input: RegisterInput): Promise<AuthPayload>;
  login(input: LoginInput): Promise<AuthPayload>;
  logout(): Promise<void>;
  logoutAll(): Promise<void>;
  me(): Promise<AuthUser>;
}

export interface AuthServices {
  session: SessionManager;
  api: ApiClient;
  auth: AuthApi;
}

/**
 * Wires the session manager, API client and auth endpoints together.
 * Tests create isolated instances with a fake `fetch`.
 */
export function createAuthServices(
  options: {
    baseUrl?: string;
    fetch?: FetchLike;
    lock?: CrossTabLock;
    channel?: BroadcastChannel | null;
  } = {},
): AuthServices {
  const baseUrl = options.baseUrl ?? env.apiBaseUrl;
  const fetchImpl: FetchLike = options.fetch ?? ((...args) => globalThis.fetch(...args));

  const session = new SessionManager({
    refreshRequest: () =>
      httpRequest<AuthPayload>(fetchImpl, `${baseUrl}/auth/refresh`, { method: 'POST' }),
    lock: options.lock,
    channel: options.channel,
  });
  const api = createApiClient({ baseUrl, session, fetch: fetchImpl });

  const auth: AuthApi = {
    register: (input) => api.post<AuthPayload>('/auth/register', input, { auth: false }),
    login: (input) => api.post<AuthPayload>('/auth/login', input, { auth: false }),
    logout: () => api.post<void>('/auth/logout', undefined, { auth: false }),
    logoutAll: () => api.post<void>('/auth/logout-all'),
    me: () => api.get<AuthUser>('/users/me'),
  };

  return { session, api, auth };
}

let defaultServices: AuthServices | undefined;

/** Lazily created application-wide instance. */
export function getDefaultAuthServices(): AuthServices {
  defaultServices ??= createAuthServices({
    channel:
      typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('sparkconnect:auth') : null,
  });
  return defaultServices;
}
