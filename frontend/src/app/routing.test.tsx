import { screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { apiError, authPayload, deferred, type FakeResponse } from '../test/fake-api';
import { renderApp } from '../test/render-app';

const signedIn = { 'POST /auth/refresh': () => ({ status: 200, body: authPayload('restored') }) };

describe('session restoration', () => {
  it('shows a loading state while restoring, then the protected page', async () => {
    const refresh = deferred<FakeResponse>();
    renderApp('/dashboard', { 'POST /auth/refresh': () => refresh.promise });

    expect(screen.getByRole('status')).toHaveTextContent('Restoring your session');
    refresh.resolve({ status: 200, body: authPayload('restored') });

    expect(await screen.findByRole('heading', { name: 'Welcome, Ava' })).toBeInTheDocument();
  });

  it('restores the session from the refresh cookie on load with a single request', async () => {
    const { api, services } = renderApp('/settings', signedIn);
    expect(await screen.findByRole('heading', { name: 'Account settings' })).toBeInTheDocument();
    expect(screen.getByText('ava.demo@sparkconnect.test')).toBeInTheDocument();
    expect(api.callsTo('POST', '/auth/refresh')).toHaveLength(1);
    expect(services.session.getAccessToken()).toBe('restored');
  });

  it('treats an unreachable server as signed out instead of hanging', async () => {
    const { router } = renderApp('/dashboard', {
      'POST /auth/refresh': () => {
        throw new TypeError('Failed to fetch');
      },
    });
    expect(await screen.findByRole('heading', { name: 'Welcome back' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/login');
  });
});

describe('protected routes', () => {
  it.each(['/dashboard', '/settings'])(
    'redirects anonymous visitors from %s to /login',
    async (path) => {
      const { router } = renderApp(path);
      expect(await screen.findByRole('heading', { name: 'Welcome back' })).toBeInTheDocument();
      expect(router.state.location.pathname).toBe('/login');
    },
  );

  it('returns the user to the page they originally requested after signing in', async () => {
    const { user, router } = renderApp('/settings', {
      'POST /auth/login': () => ({ status: 200, body: authPayload() }),
    });
    await screen.findByRole('heading', { name: 'Welcome back' });

    await user.type(screen.getByLabelText('Email'), 'ava.demo@sparkconnect.test');
    await user.type(screen.getByLabelText('Password'), 'SparkDemo-2026');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(await screen.findByRole('heading', { name: 'Account settings' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/settings');
  });

  it('sends the user to sign in with a notice when the session expires mid-use', async () => {
    const { services, router } = renderApp('/dashboard', signedIn);
    await screen.findByRole('heading', { name: 'Welcome, Ava' });

    services.session.clear('expired');

    expect(
      await screen.findByText('Your session has ended. Please sign in again.'),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/login');
  });
});

describe('guest-only routes', () => {
  it.each(['/login', '/register'])(
    'redirects signed-in users from %s to the dashboard',
    async (path) => {
      const { router } = renderApp(path, signedIn);
      expect(await screen.findByRole('heading', { name: 'Welcome, Ava' })).toBeInTheDocument();
      expect(router.state.location.pathname).toBe('/dashboard');
    },
  );
});

describe('logout', () => {
  it('revokes the session on the server, clears it locally and returns to login', async () => {
    const { user, api, router, services } = renderApp('/dashboard', {
      ...signedIn,
      'POST /auth/logout': () => ({ status: 204 }),
    });
    await screen.findByRole('heading', { name: 'Welcome, Ava' });

    await user.click(screen.getByRole('button', { name: 'Sign out' }));

    expect(await screen.findByRole('heading', { name: 'Welcome back' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/login');
    expect(api.callsTo('POST', '/auth/logout')).toHaveLength(1);
    expect(services.session.getAccessToken()).toBeNull();
    // A voluntary sign-out is not reported as an expired session.
    expect(screen.queryByText(/session has ended/)).not.toBeInTheDocument();
  });

  it('still signs out locally if the server cannot be reached', async () => {
    const { user, services } = renderApp('/dashboard', {
      ...signedIn,
      'POST /auth/logout': () => apiError(500, 'INTERNAL_ERROR'),
    });
    await screen.findByRole('heading', { name: 'Welcome, Ava' });
    await user.click(screen.getByRole('button', { name: 'Sign out' }));
    await waitFor(() => expect(services.session.getAccessToken()).toBeNull());
  });

  it('signs out of all devices from settings', async () => {
    const { user, api, router } = renderApp('/settings', {
      ...signedIn,
      'POST /auth/logout-all': () => ({ status: 204 }),
    });
    await screen.findByRole('heading', { name: 'Account settings' });

    await user.click(screen.getByRole('button', { name: 'Sign out of all devices' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/login'));
    expect(api.callsTo('POST', '/auth/logout-all')[0].headers.Authorization).toBe(
      'Bearer restored',
    );
  });
});

describe('public pages', () => {
  it('renders the welcome page for anonymous visitors', async () => {
    renderApp('/');
    expect(
      await screen.findByRole('heading', { level: 1, name: /Real conversations/ }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Create your account' })).toHaveAttribute(
      'href',
      '/register',
    );
  });

  it('renders a not-found page for unknown URLs', async () => {
    renderApp('/no/such/page');
    expect(
      await screen.findByRole('heading', { name: 'This page wandered off' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Take me home' })).toHaveAttribute('href', '/');
  });
});
