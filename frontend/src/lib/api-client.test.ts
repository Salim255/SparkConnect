import { afterEach, describe, expect, it } from 'vitest';
import { createAuthServices, type AuthServices } from '../features/auth/auth-services';
import {
  apiError,
  authPayload,
  BASE_URL,
  createFakeFetch,
  testUser,
  type FakeHandler,
} from '../test/fake-api';
import { ApiError } from './http';

let services: AuthServices | undefined;
afterEach(() => services?.session.dispose());

function setup(handlers: Record<string, FakeHandler>) {
  const api = createFakeFetch(handlers);
  services = createAuthServices({
    baseUrl: BASE_URL,
    fetch: api.fetch,
    lock: (_n, cb) => cb(),
    channel: null,
  });
  return { api, services };
}

const bearer = (token: string) => `Bearer ${token}`;

describe('API client', () => {
  it('attaches the in-memory access token and sends credentials', async () => {
    const { api, services } = setup({ 'GET /users/me': () => ({ status: 200, body: testUser }) });
    services.session.setSession(authPayload('token-1'));

    await expect(services.auth.me()).resolves.toEqual(testUser);
    expect(api.requests[0].headers.Authorization).toBe(bearer('token-1'));
    expect(api.fetch).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({ credentials: 'include' }),
    );
  });

  it('refreshes an expired access token once and retries the request', async () => {
    const { api, services } = setup({
      'GET /users/me': ({ headers }) =>
        headers.Authorization === bearer('fresh')
          ? { status: 200, body: testUser }
          : apiError(401, 'ACCESS_TOKEN_EXPIRED'),
      'POST /auth/refresh': () => ({ status: 200, body: authPayload('fresh') }),
    });
    services.session.setSession(authPayload('stale'));

    await expect(services.auth.me()).resolves.toEqual(testUser);
    expect(api.callsTo('POST', '/auth/refresh')).toHaveLength(1);
    expect(api.callsTo('GET', '/users/me')).toHaveLength(2);
    expect(services.session.getAccessToken()).toBe('fresh');
  });

  it('shares one refresh between concurrent requests that hit an expired token', async () => {
    const { api, services } = setup({
      'GET /users/me': ({ headers }) =>
        headers.Authorization === bearer('fresh')
          ? { status: 200, body: testUser }
          : apiError(401, 'ACCESS_TOKEN_EXPIRED'),
      'POST /auth/refresh': async () => {
        await new Promise((resolve) => setTimeout(resolve, 10));
        return { status: 200, body: authPayload('fresh') };
      },
    });
    services.session.setSession(authPayload('stale'));

    const results = await Promise.all([services.auth.me(), services.auth.me(), services.auth.me()]);
    expect(results).toHaveLength(3);
    expect(api.callsTo('POST', '/auth/refresh')).toHaveLength(1);
  });

  it('ends the session when refresh fails and surfaces the original error', async () => {
    const { services } = setup({
      'GET /users/me': () => apiError(401, 'ACCESS_TOKEN_EXPIRED'),
      'POST /auth/refresh': () => apiError(401, 'REFRESH_TOKEN_EXPIRED'),
    });
    services.session.setSession(authPayload('stale'));

    await expect(services.auth.me()).rejects.toMatchObject({
      status: 401,
      code: 'ACCESS_TOKEN_EXPIRED',
    });
    expect(services.session.getSnapshot()).toMatchObject({ user: null, endReason: 'expired' });
  });

  it('does not retry non-auth failures', async () => {
    const { api, services } = setup({
      'GET /users/me': () => apiError(500, 'INTERNAL_ERROR', 'boom'),
    });
    services.session.setSession(authPayload('token'));

    await expect(services.auth.me()).rejects.toBeInstanceOf(ApiError);
    expect(api.callsTo('POST', '/auth/refresh')).toHaveLength(0);
  });

  it('converts network failures into a NETWORK_ERROR ApiError', async () => {
    const { services } = setup({
      'POST /auth/login': () => {
        throw new TypeError('Failed to fetch');
      },
    });
    await expect(services.auth.login({ email: 'a@b.test', password: 'x' })).rejects.toMatchObject({
      code: 'NETWORK_ERROR',
      status: 0,
    });
  });
});
