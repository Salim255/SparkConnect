import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router';
import { AuthLayout } from '../../../components/layout/AuthLayout';
import { Alert } from '../../../components/ui/Alert';
import { Button } from '../../../components/ui/Button';
import { PasswordField } from '../../../components/ui/PasswordField';
import { TextField } from '../../../components/ui/TextField';
import { applyServerFieldErrors } from '../apply-server-errors';
import { describeAuthError } from '../error-messages';
import { loginSchema, type LoginFormInput, type LoginFormValues } from '../schemas';
import { useAuth } from '../useAuth';

export function LoginPage() {
  const { login, endReason } = useAuth();
  const [formError, setFormError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormInput, unknown, LoginFormValues>({
    resolver: zodResolver(loginSchema),
    mode: 'onTouched',
    defaultValues: { email: '', password: '' },
  });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      await login(values);
      // GuestRoute redirects to the intended page once the session is set.
    } catch (error) {
      if (!applyServerFieldErrors(error, setError, ['email', 'password'])) {
        setFormError(describeAuthError(error));
      }
    }
  });

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Sign in to pick up where your conversations left off."
      footer={
        <>
          New to SparkConnect?{' '}
          <Link
            to="/register"
            className="font-semibold text-iris-700 underline-offset-4 hover:underline"
          >
            Create an account
          </Link>
        </>
      }
    >
      <form
        onSubmit={onSubmit}
        noValidate
        className="space-y-5"
        aria-describedby={formError ? 'login-error' : undefined}
      >
        {endReason === 'expired' && !formError ? (
          <Alert tone="info">Your session has ended. Please sign in again.</Alert>
        ) : null}
        {formError ? (
          <div id="login-error">
            <Alert tone="error">{formError}</Alert>
          </div>
        ) : null}

        <TextField
          label="Email"
          type="email"
          autoComplete="email"
          inputMode="email"
          placeholder="you@example.com"
          error={errors.email?.message}
          {...register('email')}
        />

        <PasswordField
          label="Password"
          autoComplete="current-password"
          placeholder="Your password"
          error={errors.password?.message}
          {...register('password')}
        />

        <Button
          type="submit"
          size="lg"
          className="w-full"
          loading={isSubmitting}
          loadingText="Signing in…"
        >
          Sign in
        </Button>
      </form>
    </AuthLayout>
  );
}
