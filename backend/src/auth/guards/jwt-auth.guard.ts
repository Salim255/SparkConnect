import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { unauthorized } from '../../common/errors/app.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { AccountStatus } from '../../users/account-status.enum';
import { UsersService } from '../../users/users.service';
import { IS_PUBLIC_KEY } from '../auth.constants';
import type { AuthenticatedRequest } from '../authenticated-request';
import { AccessTokenService } from '../services/access-token.service';

/**
 * Global guard: every route requires a valid `Authorization: Bearer <jwt>`
 * unless decorated with @Public(). The user is re-loaded on each request so
 * suspended or deleted accounts lose access immediately.
 */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly accessTokens: AccessTokenService,
    private readonly users: UsersService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const request = context.switchToHttp().getRequest<Request>();
    const token = this.extractBearerToken(request);
    if (!token) {
      throw unauthorized(ErrorCode.AuthenticationRequired, 'Authentication is required');
    }

    const payload = await this.accessTokens.verify(token);
    const user = await this.users.findById(payload.sub);
    if (!user || user.status !== AccountStatus.Active) {
      throw unauthorized(ErrorCode.AccessTokenInvalid, 'Access token is invalid');
    }

    (request as AuthenticatedRequest).user = user;
    return true;
  }

  private extractBearerToken(request: Request): string | undefined {
    const header = request.headers.authorization;
    if (!header) return undefined;
    const [scheme, value] = header.split(' ');
    return scheme?.toLowerCase() === 'bearer' && value ? value : undefined;
  }
}
