import { vi } from 'vitest';
import type { AuthPayload, AuthUser } from '../features/auth/types';

export interface FakeRequest {
  method: string;
  path: string;
  body: unknown;
  headers: Record<string, string>;
}

export interface FakeResponse {
  status: number;
  body?: unknown;
}

export type FakeHandler = (request: FakeRequest) => FakeResponse | Promise<FakeResponse>;

export const BASE_URL = '/api/v1';

/** Fictional adult test persona. */
export const testUser: AuthUser = {
  id: '0b6f3c1e-2d4a-4f6b-9c8d-7e5f4a3b2c1d',
  firstName: 'Ava',
  lastName: 'Sterling',
  email: 'ava.demo@sparkconnect.test',
  status: 'active',
  createdAt: '2026-01-15T10:00:00.000Z',
  updatedAt: '2026-01-15T10:00:00.000Z',
};

export function authPayload(accessToken = 'access-1', user: AuthUser = testUser): AuthPayload {
  return { accessToken, tokenType: 'Bearer', expiresIn: 900, user };
}

export const apiError = (
  status: number,
  code: string,
  message = code,
  details?: unknown,
): FakeResponse => ({
  status,
  body: {
    statusCode: status,
    error: 'Error',
    code,
    message,
    details,
    path: '/',
    timestamp: new Date().toISOString(),
  },
});

/**
 * fetch() stand-in that routes "METHOD /path" to handlers. Unhandled routes
 * fail loudly so tests never hit the network.
 */
export function createFakeFetch(handlers: Record<string, FakeHandler>) {
  const requests: FakeRequest[] = [];

  const fetchMock = vi.fn(
    async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      const url =
        typeof input === 'string' ? input : input instanceof URL ? input.pathname : input.url;
      const path = url.startsWith(BASE_URL) ? url.slice(BASE_URL.length) : url;
      const method = (init?.method ?? 'GET').toUpperCase();
      const headers = (init?.headers ?? {}) as Record<string, string>;
      const request: FakeRequest = {
        method,
        path,
        headers,
        body: typeof init?.body === 'string' ? JSON.parse(init.body) : undefined,
      };
      requests.push(request);

      const handler = handlers[`${method} ${path}`];
      if (!handler) throw new Error(`Unhandled fake request: ${method} ${path}`);
      const response = await handler(request);
      return response.status === 204
        ? new Response(null, { status: 204 })
        : new Response(JSON.stringify(response.body ?? null), {
            status: response.status,
            headers: { 'Content-Type': 'application/json' },
          });
    },
  );

  return {
    fetch: fetchMock as unknown as typeof fetch,
    requests,
    callsTo: (method: string, path: string) =>
      requests.filter((r) => r.method === method && r.path === path),
  };
}

/** Returns a promise plus its resolver, for controlling request timing. */
export function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => (resolve = res));
  return { promise, resolve };
}
