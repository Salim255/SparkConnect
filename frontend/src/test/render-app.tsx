import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach } from 'vitest';
import { routes } from '../app/routes';
import { AuthProvider } from '../features/auth/AuthProvider';
import { createAuthServices } from '../features/auth/auth-services';
import { BASE_URL, createFakeFetch, type FakeHandler } from './fake-api';

const disposers: Array<() => void> = [];
afterEach(() => {
  while (disposers.length) disposers.pop()?.();
});

/**
 * Renders the real route table and AuthProvider against a fake backend.
 * By default there is no session (refresh returns 401).
 */
export function renderApp(path: string, handlers: Record<string, FakeHandler> = {}) {
  const api = createFakeFetch({
    'POST /auth/refresh': () => ({
      status: 401,
      body: { code: 'REFRESH_TOKEN_MISSING', message: 'No active session' },
    }),
    ...handlers,
  });
  const services = createAuthServices({
    baseUrl: BASE_URL,
    fetch: api.fetch,
    lock: (_name, callback) => callback(),
    channel: null,
  });
  disposers.push(() => services.session.dispose());

  const router = createMemoryRouter(routes, { initialEntries: [path] });
  const user = userEvent.setup();
  const view = render(
    <AuthProvider services={services}>
      <RouterProvider router={router} />
    </AuthProvider>,
  );

  return { ...view, router, services, api, user };
}
