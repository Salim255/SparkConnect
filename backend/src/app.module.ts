import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { AUTH_THROTTLE_KEY } from './auth/auth.constants';
import { AuthModule } from './auth/auth.module';
import { configNamespaces, rateLimitConfig, RateLimitConfig } from './config/configuration';
import { validateEnvironment } from './config/env.validation';
import { DatabaseModule } from './database/database.module';
import { HealthModule } from './health/health.module';
import { UsersModule } from './users/users.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      cache: true,
      // Tests supply their environment explicitly (see test/setup-env.ts).
      ignoreEnvFile: process.env.NODE_ENV === 'test',
      envFilePath: ['.env'],
      load: configNamespaces,
      validate: validateEnvironment,
    }),
    ThrottlerModule.forRootAsync({
      inject: [rateLimitConfig.KEY],
      useFactory: (config: RateLimitConfig) => ({
        throttlers: [
          { name: 'default', ttl: config.defaultTtlMs, limit: config.defaultLimit },
          {
            name: 'auth',
            ttl: config.authTtlMs,
            limit: config.authLimit,
            // Only routes decorated with @AuthThrottle() count against this bucket.
            skipIf: (context) =>
              !Reflect.getMetadata(AUTH_THROTTLE_KEY, context.getHandler()) &&
              !Reflect.getMetadata(AUTH_THROTTLE_KEY, context.getClass()),
          },
        ],
      }),
    }),
    DatabaseModule,
    HealthModule,
    UsersModule,
    AuthModule,
  ],
  providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {}
