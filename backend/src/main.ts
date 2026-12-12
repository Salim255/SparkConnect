import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module';
import { configureApp } from './bootstrap/configure-app';
import { setupSwagger, SWAGGER_PATH } from './bootstrap/swagger';
import { API_BASE_PATH } from './common/api.constants';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { bufferLogs: false });
  app.useBodyParser('json', { limit: '100kb' });

  const config = configureApp(app);
  if (config.swaggerEnabled) setupSwagger(app);

  await app.listen(config.port, config.host);

  const logger = new Logger('Bootstrap');
  const url = `http://localhost:${config.port}`;
  logger.log(`SparkConnect API (${config.nodeEnv}) listening on ${url}${API_BASE_PATH}`);
  if (config.swaggerEnabled) logger.log(`Swagger UI available at ${url}/${SWAGGER_PATH}`);
}

void bootstrap();
