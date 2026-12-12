import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { Link } from 'react-router';
import { AuthLayout } from '../../../components/layout/AuthLayout';
import { Alert } from '../../../components/ui/Alert';
import { Button } from '../../../components/ui/Button';
import { PasswordField } from '../../../components/ui/PasswordField';
import { TextField } from '../../../components/ui/TextField';
import { cn } from '../../../lib/cn';
import { ApiError } from '../../../lib/http';
import { applyServerFieldErrors } from '../apply-server-errors';
import { describeAuthError } from '../error-messages';
import {
  passwordRules,
  registerSchema,
  type RegisterFormInput,
  type RegisterFormValues,
} from '../schemas';
import { AuthErrorCode } from '../types';
import { useAuth } from '../useAuth';

function PasswordChecklist({ password }: { password: string }) {
  return (
    <ul className="mt-1 grid gap-1 sm:grid-cols-3" aria-label="Password requirements">
      {passwordRules.map((rule) => {
        const met = rule.test(password);
        return (
          <li
            key={rule.id}
            className={cn(
              'flex items-center gap-1.5 text-xs transition-colors',
              met ? 'text-emerald-700' : 'text-ink-500',
            )}
          >
            <span
              aria-hidden="true"
              className={cn(
                'grid size-4 place-items-center rounded-full transition-colors',
                met ? 'bg-emerald-100' : 'bg-ink-100',
              )}
            >
              {met ? (
                <svg viewBox="0 0 20 20" className="size-3" fill="currentColor">
                  <path d="M7.7 13.3 4.4 10l-1.1 1.1 4.4 4.4 9-9-1.1-1.1z" />
                </svg>
              ) : (
                <span className="size-1.5 rounded-full bg-ink-300" />
              )}
            </span>
            {rule.label}
            <span className="sr-only">{met ? '(met)' : '(not met)'}</span>
          </li>
        );
      })}
    </ul>
  );
}

const FIELDS = ['firstName', 'lastName', 'email', 'password'] as const;

export function RegisterPage() {
  const { register: createAccount } = useAuth();
  const [formError, setFormError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setError,
    control,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormInput, unknown, RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    mode: 'onTouched',
    defaultValues: { firstName: '', lastName: '', email: '', password: '', confirmPassword: '' },
  });
  const password = useWatch({ control, name: 'password' }) ?? '';

  const onSubmit = handleSubmit(async ({ confirmPassword: _confirm, ...values }) => {
    setFormError(null);
    try {
      await createAccount(values);
    } catch (error) {
      if (error instanceof ApiError && error.code === AuthErrorCode.EmailAlreadyRegistered) {
        setError(
          'email',
          { type: 'server', message: 'An account with this email already exists.' },
          { shouldFocus: true },
        );
        return;
      }
      if (!applyServerFieldErrors(error, setError, FIELDS)) setFormError(describeAuthError(error));
    }
  });

  const emailTaken =
    errors.email?.type === 'server' && errors.email.message?.includes('already exists');

  return (
    <AuthLayout
      title="Create your account"
      subtitle="It takes less than a minute. Your story starts with a hello."
      footer={
        <>
          Already have an account?{' '}
          <Link
            to="/login"
            className="font-semibold text-iris-700 underline-offset-4 hover:underline"
          >
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} noValidate className="space-y-5">
        {formError ? <Alert tone="error">{formError}</Alert> : null}

        <div className="grid gap-5 sm:grid-cols-2">
          <TextField
            label="First name"
            autoComplete="given-name"
            placeholder="Ava"
            error={errors.firstName?.message}
            {...register('firstName')}
          />
          <TextField
            label="Last name"
            autoComplete="family-name"
            placeholder="Sterling"
            error={errors.lastName?.message}
            {...register('lastName')}
          />
        </div>

        <TextField
          label="Email"
          type="email"
          autoComplete="email"
          inputMode="email"
          placeholder="you@example.com"
          error={errors.email?.message}
          hint={
            emailTaken ? (
              <>
                Is it you?{' '}
                <Link
                  to="/login"
                  className="font-semibold text-iris-700 underline-offset-4 hover:underline"
                >
                  Sign in instead
                </Link>
              </>
            ) : undefined
          }
          {...register('email')}
        />

        <PasswordField
          label="Password"
          autoComplete="new-password"
          placeholder="Create a password"
          error={errors.password?.message}
          hint={<PasswordChecklist password={password} />}
          {...register('password')}
        />

        <PasswordField
          label="Confirm password"
          autoComplete="new-password"
          placeholder="Repeat your password"
          error={errors.confirmPassword?.message}
          {...register('confirmPassword')}
        />

        <Button
          type="submit"
          size="lg"
          className="w-full"
          loading={isSubmitting}
          loadingText="Creating your account…"
        >
          Create account
        </Button>

        <p className="text-center text-xs leading-relaxed text-ink-400">
          By creating an account you confirm you are at least 18 years old.
        </p>
      </form>
    </AuthLayout>
  );
}
