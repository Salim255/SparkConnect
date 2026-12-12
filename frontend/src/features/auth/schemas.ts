import { z } from 'zod';

/** Mirrors the backend rules in backend/src/auth/dto/register.dto.ts. */
export const NAME_PATTERN = /^\p{L}[\p{L}\p{M}' .-]*$/u;
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_BYTES = 72;

const utf8Length = (value: string) => new TextEncoder().encode(value).length;

const emailField = z
  .string()
  .trim()
  .min(1, 'Email is required')
  .max(254, 'Email must be at most 254 characters')
  .pipe(z.email('Enter a valid email address'))
  .transform((value) => value.toLowerCase());

const nameField = (label: string) =>
  z
    .string()
    .transform((value) => value.trim().replace(/\s+/g, ' '))
    .pipe(
      z
        .string()
        .min(1, `${label} is required`)
        .max(50, `${label} must be at most 50 characters`)
        .regex(
          NAME_PATTERN,
          `${label} can only contain letters, spaces, apostrophes, hyphens and dots`,
        ),
    );

export const passwordRules = [
  {
    id: 'length',
    label: `At least ${PASSWORD_MIN_LENGTH} characters`,
    test: (v: string) => v.length >= PASSWORD_MIN_LENGTH,
  },
  { id: 'letter', label: 'Contains a letter', test: (v: string) => /\p{L}/u.test(v) },
  { id: 'number', label: 'Contains a number', test: (v: string) => /\d/.test(v) },
] as const;

const newPasswordField = z
  .string()
  .min(1, 'Password is required')
  .min(PASSWORD_MIN_LENGTH, `Password must be at least ${PASSWORD_MIN_LENGTH} characters`)
  .refine((value) => utf8Length(value) <= PASSWORD_MAX_BYTES, 'Password is too long')
  .refine(
    (value) => /\p{L}/u.test(value) && /\d/.test(value),
    'Password must contain at least one letter and one number',
  );

export const loginSchema = z.object({
  email: emailField,
  password: z.string().min(1, 'Password is required'),
});

export const registerSchema = z
  .object({
    firstName: nameField('First name'),
    lastName: nameField('Last name'),
    email: emailField,
    password: newPasswordField,
    confirmPassword: z.string().min(1, 'Please confirm your password'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Passwords do not match',
  });

export type LoginFormInput = z.input<typeof loginSchema>;
export type LoginFormValues = z.output<typeof loginSchema>;
export type RegisterFormInput = z.input<typeof registerSchema>;
export type RegisterFormValues = z.output<typeof registerSchema>;
