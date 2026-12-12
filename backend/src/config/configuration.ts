import { isAbsolute, resolve } from 'node:path';
import { ConfigType, registerAs } from '@nestjs/config';
import { NodeEnvironment, validateEnvironment } from './env.validation';

/**
 * Typed configuration namespaces. Each factory re-validates process.env, which
 * keeps them usable both inside Nest (via ConfigModule) and in standalone
 * scripts such as the TypeORM CLI data source.
 */

const env = () => validateEnvironment(process.env);

/** Resolves the TRUST_PROXY value into what Express' "trust proxy" setting accepts. */
function parseTrustProxy(value: string): boolean | number | string {
  const normalized = value.trim().toLowerCase();
  if (normalized === 'true') return true;
  if (normalized === 'false' || normalized === '') return false;
  if (/^\d+$/.test(normalized)) return Number(normalized);
  return value;
}

export const appConfig = registerAs('app', () => {
  const e = env();
  const isProduction = e.NODE_ENV === NodeEnvironment.Production;
  return {
    nodeEnv: e.NODE_ENV,
    isProduction,
    isTest: e.NODE_ENV === NodeEnvironment.Test,
    port: e.PORT,
    host: e.HOST,
    trustProxy: parseTrustProxy(e.TRUST_PROXY),
    swaggerEnabled: e.SWAGGER_ENABLED ?? !isProduction,
    corsOrigins: e.CORS_ORIGINS.split(',')
      .map((origin) => origin.trim())
      .filter(Boolean),
  };
});

export const databaseConfig = registerAs('database', () => {
  const e = env();
  const inMemory = e.DB_PATH === ':memory:';
  return {
    /** Absolute file path, or null for an in-memory database. */
    path: inMemory ? null : isAbsolute(e.DB_PATH) ? e.DB_PATH : resolve(process.cwd(), e.DB_PATH),
    migrationsRun: e.DB_MIGRATIONS_RUN,
    logging: e.DB_LOGGING,
  };
});

export const authConfig = registerAs('auth', () => {
  const e = env();
  const isProduction = e.NODE_ENV === NodeEnvironment.Production;
  return {
    accessTokenSecret: e.JWT_ACCESS_SECRET,
    accessTokenTtlSeconds: e.JWT_ACCESS_TTL_SECONDS,
    issuer: e.JWT_ISSUER,
    audience: e.JWT_AUDIENCE,
    refreshTokenTtlSeconds: e.REFRESH_TOKEN_TTL_SECONDS,
    refreshTokenReuseGraceSeconds: e.REFRESH_TOKEN_REUSE_GRACE_SECONDS,
    bcryptSaltRounds: e.BCRYPT_SALT_ROUNDS,
    cookie: {
      name: e.REFRESH_COOKIE_NAME,
      secure: e.COOKIE_SECURE ?? isProduction,
      sameSite: e.COOKIE_SAME_SITE,
      domain: e.COOKIE_DOMAIN,
    },
  };
});

export const rateLimitConfig = registerAs('rateLimit', () => {
  const e = env();
  return {
    defaultTtlMs: e.RATE_LIMIT_TTL_SECONDS * 1000,
    defaultLimit: e.RATE_LIMIT_LIMIT,
    authTtlMs: e.AUTH_RATE_LIMIT_TTL_SECONDS * 1000,
    authLimit: e.AUTH_RATE_LIMIT_LIMIT,
  };
});

export type AppConfig = ConfigType<typeof appConfig>;
export type DatabaseConfig = ConfigType<typeof databaseConfig>;
export type AuthConfig = ConfigType<typeof authConfig>;
export type RateLimitConfig = ConfigType<typeof rateLimitConfig>;

export const configNamespaces = [appConfig, databaseConfig, authConfig, rateLimitConfig];
