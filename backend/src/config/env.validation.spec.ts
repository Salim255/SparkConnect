import { validateEnvironment } from './env.validation';

const base = { JWT_ACCESS_SECRET: 'x'.repeat(40) };

describe('validateEnvironment', () => {
  it('applies defaults and coerces types', () => {
    const env = validateEnvironment({
      ...base,
      PORT: '4000',
      DB_MIGRATIONS_RUN: 'false',
      COOKIE_SECURE: 'true',
    });
    expect(env.PORT).toBe(4000);
    expect(env.DB_MIGRATIONS_RUN).toBe(false);
    expect(env.COOKIE_SECURE).toBe(true);
    expect(env.JWT_ACCESS_TTL_SECONDS).toBe(900);
    expect(env.COOKIE_SAME_SITE).toBe('strict');
  });

  it('requires a sufficiently long JWT secret', () => {
    expect(() => validateEnvironment({ JWT_ACCESS_SECRET: 'short' })).toThrow(/JWT_ACCESS_SECRET/);
    expect(() => validateEnvironment({})).toThrow(/JWT_ACCESS_SECRET/);
  });

  it('rejects SameSite=None without Secure cookies', () => {
    expect(() =>
      validateEnvironment({ ...base, COOKIE_SAME_SITE: 'none', COOKIE_SECURE: 'false' }),
    ).toThrow(/COOKIE_SECURE=true/);
  });

  it('refuses the placeholder secret in production', () => {
    expect(() =>
      validateEnvironment({
        NODE_ENV: 'production',
        JWT_ACCESS_SECRET: 'replace-with-a-long-random-secret-at-least-32-characters',
      }),
    ).toThrow(/placeholder/);
  });

  it('rejects invalid enum and numeric values', () => {
    expect(() => validateEnvironment({ ...base, COOKIE_SAME_SITE: 'sometimes' })).toThrow(
      /COOKIE_SAME_SITE/,
    );
    expect(() => validateEnvironment({ ...base, BCRYPT_SALT_ROUNDS: '2' })).toThrow(
      /BCRYPT_SALT_ROUNDS/,
    );
  });
});
