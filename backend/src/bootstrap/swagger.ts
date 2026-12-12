import { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { API_PREFIX } from '../common/api.constants';
import { authConfig, AuthConfig } from '../config/configuration';

export const SWAGGER_PATH = `${API_PREFIX}/docs`;

export function setupSwagger(app: INestApplication): void {
  const auth = app.get<AuthConfig>(authConfig.KEY);
  const document = SwaggerModule.createDocument(
    app,
    new DocumentBuilder()
      .setTitle('SparkConnect API')
      .setDescription(
        'Authentication foundation for SparkConnect. Access tokens are short-lived JWTs sent as ' +
          '`Authorization: Bearer <token>`; refresh tokens live in an HTTP-only cookie.',
      )
      .setVersion('1.0')
      .addBearerAuth()
      .addCookieAuth(auth.cookie.name, { type: 'apiKey', in: 'cookie' }, 'refresh-cookie')
      .build(),
  );
  SwaggerModule.setup(SWAGGER_PATH, app, document, {
    jsonDocumentUrl: `${SWAGGER_PATH}/openapi.json`,
    swaggerOptions: { persistAuthorization: false },
  });
}
