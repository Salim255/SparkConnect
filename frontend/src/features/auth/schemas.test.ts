import { describe, expect, it } from 'vitest';
import { loginSchema, registerSchema } from './schemas';

const valid = {
  firstName: 'Ava',
  lastName: "O'Neil-Hart",
  email: 'Ava.Demo@Example.test',
  password: 'Sunrise-Walks-42',
  confirmPassword: 'Sunrise-Walks-42',
};

const messagesFor = (result: ReturnType<typeof registerSchema.safeParse>, field: string) =>
  result.success
    ? []
    : result.error.issues.filter((i) => i.path[0] === field).map((i) => i.message);

describe('registerSchema', () => {
  it('accepts valid input and normalizes email and names', () => {
    const result = registerSchema.parse({
      ...valid,
      firstName: '  Ava  Grace ',
      email: '  Ava.Demo@Example.TEST ',
    });
    expect(result.firstName).toBe('Ava Grace');
    expect(result.email).toBe('ava.demo@example.test');
  });

  it('requires names and rejects unsupported characters', () => {
    const result = registerSchema.safeParse({ ...valid, firstName: '   ', lastName: 'R2-D2' });
    expect(messagesFor(result, 'firstName')[0]).toBe('First name is required');
    expect(messagesFor(result, 'lastName')[0]).toMatch(/can only contain letters/);
  });

  it('validates email format', () => {
    const result = registerSchema.safeParse({ ...valid, email: 'not-an-email' });
    expect(messagesFor(result, 'email')).toEqual(['Enter a valid email address']);
  });

  it('enforces the password policy', () => {
    expect(
      messagesFor(
        registerSchema.safeParse({ ...valid, password: 'short1', confirmPassword: 'short1' }),
        'password',
      )[0],
    ).toBe('Password must be at least 8 characters');
    expect(
      messagesFor(
        registerSchema.safeParse({
          ...valid,
          password: 'lettersonly',
          confirmPassword: 'lettersonly',
        }),
        'password',
      ),
    ).toEqual(['Password must contain at least one letter and one number']);
    const long = `a1${'é'.repeat(40)}`;
    expect(
      messagesFor(
        registerSchema.safeParse({ ...valid, password: long, confirmPassword: long }),
        'password',
      ),
    ).toContain('Password is too long');
  });

  it('requires matching passwords', () => {
    const result = registerSchema.safeParse({ ...valid, confirmPassword: 'Different-42' });
    expect(messagesFor(result, 'confirmPassword')).toEqual(['Passwords do not match']);
  });
});

describe('loginSchema', () => {
  it('requires email and password', () => {
    const result = loginSchema.safeParse({ email: '', password: '' });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues.map((i) => i.message)).toEqual(
        expect.arrayContaining(['Email is required', 'Password is required']),
      );
    }
  });
});
