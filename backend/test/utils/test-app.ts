import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { DataSource } from 'typeorm';
import request from 'supertest';
import type { App } from 'supertest/types';
import { AppModule } from '../../src/app.module';
import { configureApp } from '../../src/bootstrap/configure-app';
import { rateLimitConfig, RateLimitConfig } from '../../src/config/configuration';

export const API = '/api/v1';
export const COOKIE_NAME = 'sc_refresh';

export interface TestApp {
  app: INestApplication<App>;
  http: () => ReturnType<typeof request>;
  dataSource: DataSource;
  close: () => Promise<void>;
}

/**
 * Boots the full application (real AppModule, real global pipeline) against
 * a fresh in-memory SQLite database with migrations applied.
 */
export async function createTestApp(
  options: { rateLimit?: Partial<RateLimitConfig> } = {},
): Promise<TestApp> {
  const builder = Test.createTestingModule({ imports: [AppModule] });

  if (options.rateLimit) {
    const base = rateLimitConfig();
    builder.overrideProvider(rateLimitConfig.KEY).useValue({ ...base, ...options.rateLimit });
  }

  const moduleRef = await builder.compile();
  const app = moduleRef.createNestApplication<INestApplication<App>>({ logger: false });
  configureApp(app);
  await app.init();

  return {
    app,
    http: () => request(app.getHttpServer()),
    dataSource: app.get(DataSource),
    close: () => app.close(),
  };
}

let userCounter = 0;

/** Fictional adult test persona with a unique email address. */
export function makeUser(
  overrides: Partial<Record<'firstName' | 'lastName' | 'email' | 'password', string>> = {},
) {
  userCounter += 1;
  return {
    firstName: 'Maya',
    lastName: 'Lindqvist',
    email: `maya.test${userCounter}@example.test`,
    password: 'Moonlit-Picnic-27',
    ...overrides,
  };
}

/** Returns the raw `Set-Cookie` header for the refresh cookie, if present. */
export function getRefreshSetCookie(res: request.Response): string | undefined {
  const header = res.headers['set-cookie'] as unknown as string[] | string | undefined;
  const cookies = Array.isArray(header) ? header : header ? [header] : [];
  return cookies.find((cookie) => cookie.startsWith(`${COOKIE_NAME}=`));
}

/** Extracts the refresh token value from a response's Set-Cookie header. */
export function getRefreshToken(res: request.Response): string | undefined {
  const cookie = getRefreshSetCookie(res);
  const value = cookie?.split(';')[0].slice(COOKIE_NAME.length + 1);
  return value || undefined;
}

export const refreshCookie = (token: string) => `${COOKIE_NAME}=${token}`;
