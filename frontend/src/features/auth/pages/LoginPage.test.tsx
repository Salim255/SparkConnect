import { screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { apiError, authPayload } from '../../../test/fake-api';
import { renderApp } from '../../../test/render-app';

async function renderLogin(handlers = {}) {
  const app = renderApp('/login', handlers);
  await screen.findByRole('heading', { name: 'Welcome back' });
  return app;
}

describe('LoginPage', () => {
  it('renders accessible, labelled form controls', async () => {
    await renderLogin();
    expect(screen.getByLabelText('Email')).toHaveAttribute('type', 'email');
    expect(screen.getByLabelText('Email')).toHaveAttribute('autocomplete', 'email');
    expect(screen.getByLabelText('Password')).toHaveAttribute('autocomplete', 'current-password');
  });

  it('shows inline validation messages and does not submit invalid input', async () => {
    const { user, api } = await renderLogin();

    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(await screen.findByText('Email is required')).toBeInTheDocument();
    expect(screen.getByText('Password is required')).toBeInTheDocument();
    expect(screen.getByLabelText('Email')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByLabelText('Email')).toHaveFocus();
    expect(api.callsTo('POST', '/auth/login')).toHaveLength(0);
  });

  it('validates the email format on blur', async () => {
    const { user } = await renderLogin();
    await user.type(screen.getByLabelText('Email'), 'not-an-email');
    await user.tab();
    expect(await screen.findByText('Enter a valid email address')).toBeInTheDocument();
  });

  it('toggles password visibility', async () => {
    const { user } = await renderLogin();
    const input = screen.getByLabelText('Password');
    expect(input).toHaveAttribute('type', 'password');

    await user.click(screen.getByRole('button', { name: 'Show password' }));
    expect(input).toHaveAttribute('type', 'text');
    expect(screen.getByRole('button', { name: 'Hide password' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    await user.click(screen.getByRole('button', { name: 'Hide password' }));
    expect(input).toHaveAttribute('type', 'password');
  });

  it('shows a clear error for invalid credentials', async () => {
    const { user } = await renderLogin({
      'POST /auth/login': () =>
        apiError(401, 'INVALID_CREDENTIALS', 'Email or password is incorrect'),
    });

    await user.type(screen.getByLabelText('Email'), 'ava.demo@sparkconnect.test');
    await user.type(screen.getByLabelText('Password'), 'wrong-password-1');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/didn’t match/);
  });

  it('explains rate limiting', async () => {
    const { user } = await renderLogin({
      'POST /auth/login': () => apiError(429, 'TOO_MANY_REQUESTS'),
    });
    await user.type(screen.getByLabelText('Email'), 'ava.demo@sparkconnect.test');
    await user.type(screen.getByLabelText('Password'), 'whatever-1');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/Too many attempts/);
  });

  it('signs in with a normalized email and lands on the dashboard', async () => {
    const { user, api, router } = await renderLogin({
      'POST /auth/login': () => ({ status: 200, body: authPayload('login-token') }),
    });

    await user.type(screen.getByLabelText('Email'), '  Ava.Demo@SparkConnect.TEST ');
    await user.type(screen.getByLabelText('Password'), 'SparkDemo-2026');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(await screen.findByRole('heading', { name: 'Welcome, Ava' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/dashboard');
    expect(api.callsTo('POST', '/auth/login')[0].body).toEqual({
      email: 'ava.demo@sparkconnect.test',
      password: 'SparkDemo-2026',
    });
  });

  it('disables the submit button while signing in', async () => {
    let release!: () => void;
    const { user } = await renderLogin({
      'POST /auth/login': () =>
        new Promise((resolve) => {
          release = () => resolve({ status: 200, body: authPayload() });
        }),
    });

    await user.type(screen.getByLabelText('Email'), 'ava.demo@sparkconnect.test');
    await user.type(screen.getByLabelText('Password'), 'SparkDemo-2026');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    const busy = await screen.findByRole('button', { name: /Signing in/ });
    expect(busy).toBeDisabled();
    release();
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: /Signing in/ })).not.toBeInTheDocument(),
    );
  });
});
