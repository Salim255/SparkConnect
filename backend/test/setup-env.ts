/**
 * Deterministic environment for unit and e2e tests. Runs before any test
 * module is imported, so config factories see these values. Uses an
 * in-memory SQLite database; the real migrations are applied on startup.
 */
process.env.NODE_ENV = 'test';
process.env.DB_PATH = ':memory:';
process.env.DB_MIGRATIONS_RUN = 'true';
process.env.DB_LOGGING = 'false';
process.env.JWT_ACCESS_SECRET = 'test-only-secret-value-that-is-long-enough-1234567890';
process.env.JWT_ACCESS_TTL_SECONDS = '900';
process.env.REFRESH_TOKEN_TTL_SECONDS = '3600';
process.env.REFRESH_TOKEN_REUSE_GRACE_SECONDS = '10';
process.env.BCRYPT_SALT_ROUNDS = '4';
process.env.COOKIE_SECURE = 'false';
process.env.COOKIE_SAME_SITE = 'strict';
process.env.CORS_ORIGINS = 'http://localhost:5173';
process.env.SWAGGER_ENABLED = 'false';
process.env.RATE_LIMIT_LIMIT = '10000';
process.env.AUTH_RATE_LIMIT_LIMIT = '10000';
