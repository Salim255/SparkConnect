import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { apiError, authPayload } from '../../../test/fake-api';
import { renderApp } from '../../../test/render-app';

async function renderRegister(handlers = {}) {
  const app = renderApp('/register', handlers);
  await screen.findByRole('heading', { name: 'Create your account' });
  return app;
}

async function fillValidForm(user: ReturnType<typeof renderApp>['user']) {
  await user.type(screen.getByLabelText('First name'), 'Ava');
  await user.type(screen.getByLabelText('Last name'), 'Sterling');
  await user.type(screen.getByLabelText('Email'), 'ava.demo@sparkconnect.test');
  await user.type(screen.getByLabelText('Password'), 'Sunrise-Walks-42');
  await user.type(screen.getByLabelText('Confirm password'), 'Sunrise-Walks-42');
}

describe('RegisterPage', () => {
  it('shows required-field errors on empty submit', async () => {
    const { user, api } = await renderRegister();
    await user.click(screen.getByRole('button', { name: 'Create account' }));

    expect(await screen.findByText('First name is required')).toBeInTheDocument();
    expect(screen.getByText('Last name is required')).toBeInTheDocument();
    expect(screen.getByText('Email is required')).toBeInTheDocument();
    expect(screen.getByText('Password is required')).toBeInTheDocument();
    expect(screen.getByText('Please confirm your password')).toBeInTheDocument();
    expect(api.callsTo('POST', '/auth/register')).toHaveLength(0);
  });

  it('enforces password rules and live checklist', async () => {
    const { user } = await renderRegister();
    const checklist = screen.getByRole('list', { name: 'Password requirements' });
    expect(within(checklist).getByText('Contains a number').parentElement).toHaveTextContent(
      '(not met)',
    );

    await user.type(screen.getByLabelText('Password'), 'lettersonly');
    await user.tab();
    expect(
      await screen.findByText('Password must contain at least one letter and one number'),
    ).toBeInTheDocument();
    expect(within(checklist).getByText('At least 8 characters').parentElement).toHaveTextContent(
      '(met)',
    );
  });

  it('detects mismatched passwords', async () => {
    const { user } = await renderRegister();
    await user.type(screen.getByLabelText('Password'), 'Sunrise-Walks-42');
    await user.type(screen.getByLabelText('Confirm password'), 'Sunrise-Walks-43');
    await user.click(screen.getByRole('button', { name: 'Create account' }));
    expect(await screen.findByText('Passwords do not match')).toBeInTheDocument();
  });

  it('has independent visibility toggles for both password fields', async () => {
    const { user } = await renderRegister();
    await user.click(screen.getByRole('button', { name: 'Show confirm password' }));
    expect(screen.getByLabelText('Confirm password')).toHaveAttribute('type', 'text');
    expect(screen.getByLabelText('Password')).toHaveAttribute('type', 'password');
  });

  it('highlights a duplicate email and offers to sign in', async () => {
    const { user } = await renderRegister({
      'POST /auth/register': () => apiError(409, 'EMAIL_ALREADY_REGISTERED'),
    });
    await fillValidForm(user);
    await user.click(screen.getByRole('button', { name: 'Create account' }));

    expect(
      await screen.findByText('An account with this email already exists.'),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Email')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByRole('link', { name: 'Sign in instead' })).toHaveAttribute('href', '/login');
  });

  it('maps server-side validation errors onto fields', async () => {
    const { user } = await renderRegister({
      'POST /auth/register': () =>
        apiError(400, 'VALIDATION_FAILED', 'Request validation failed', [
          { field: 'lastName', messages: ['Last name contains unsupported characters'] },
        ]),
    });
    await fillValidForm(user);
    await user.click(screen.getByRole('button', { name: 'Create account' }));
    expect(
      await screen.findByText('Last name contains unsupported characters'),
    ).toBeInTheDocument();
  });

  it('creates the account without sending the confirmation field', async () => {
    const { user, api, router } = await renderRegister({
      'POST /auth/register': () => ({ status: 201, body: authPayload('new-token') }),
    });
    await fillValidForm(user);
    await user.click(screen.getByRole('button', { name: 'Create account' }));

    expect(await screen.findByRole('heading', { name: 'Welcome, Ava' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/dashboard');
    expect(api.callsTo('POST', '/auth/register')[0].body).toEqual({
      firstName: 'Ava',
      lastName: 'Sterling',
      email: 'ava.demo@sparkconnect.test',
      password: 'Sunrise-Walks-42',
    });
  });
});
