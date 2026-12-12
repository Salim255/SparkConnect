import { INestApplication, ValidationPipe, VersioningType } from '@nestjs/common';
import { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { API_PREFIX, API_VERSION } from '../common/api.constants';
import { AllExceptionsFilter } from '../common/filters/all-exceptions.filter';
import { validationExceptionFactory } from '../common/validation/validation-exception.factory';
import { appConfig, AppConfig } from '../config/configuration';

/**
 * Applies every global concern (security headers, cookies, CORS, versioned
 * prefix, validation, error format). Shared by main.ts and the e2e tests so
 * tests exercise exactly the production pipeline.
 */
export function configureApp(app: INestApplication): AppConfig {
  const config = app.get<AppConfig>(appConfig.KEY);
  const expressApp = app as NestExpressApplication;

  expressApp.set('trust proxy', config.trustProxy);
  expressApp.disable('x-powered-by');

  app.use(
    helmet({
      // Swagger UI needs inline scripts/styles; the API itself serves only JSON.
      contentSecurityPolicy: config.swaggerEnabled ? false : undefined,
    }),
  );
  app.use(cookieParser());

  app.enableCors({
    origin: config.corsOrigins,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    maxAge: 600,
  });

  app.setGlobalPrefix(API_PREFIX);
  app.enableVersioning({ type: VersioningType.URI, defaultVersion: API_VERSION });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      // Report one message per field (the most fundamental failing rule).
      stopAtFirstError: true,
      exceptionFactory: validationExceptionFactory,
    }),
  );
  app.useGlobalFilters(new AllExceptionsFilter());
  app.enableShutdownHooks();

  return config;
}
