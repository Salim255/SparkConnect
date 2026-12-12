import { Inject, Injectable } from '@nestjs/common';
import { JwtService, TokenExpiredError } from '@nestjs/jwt';
import { unauthorized } from '../../common/errors/app.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { authConfig, AuthConfig } from '../../config/configuration';
import { ACCESS_TOKEN_TYPE } from '../auth.constants';

export interface AccessTokenPayload {
  sub: string;
  typ: typeof ACCESS_TOKEN_TYPE;
}

export interface IssuedAccessToken {
  token: string;
  expiresIn: number;
}

/** Issues and verifies short-lived, stateless JWT access tokens (HS256). */
@Injectable()
export class AccessTokenService {
  constructor(
    private readonly jwt: JwtService,
    @Inject(authConfig.KEY) private readonly config: AuthConfig,
  ) {}

  async issue(userId: string): Promise<IssuedAccessToken> {
    const payload: AccessTokenPayload = { sub: userId, typ: ACCESS_TOKEN_TYPE };
    const token = await this.jwt.signAsync(payload);
    return { token, expiresIn: this.config.accessTokenTtlSeconds };
  }

  async verify(token: string): Promise<AccessTokenPayload> {
    let payload: Partial<AccessTokenPayload>;
    try {
      payload = await this.jwt.verifyAsync<AccessTokenPayload>(token);
    } catch (error) {
      if (error instanceof TokenExpiredError) {
        throw unauthorized(ErrorCode.AccessTokenExpired, 'Access token has expired');
      }
      throw unauthorized(ErrorCode.AccessTokenInvalid, 'Access token is invalid');
    }

    if (payload.typ !== ACCESS_TOKEN_TYPE || typeof payload.sub !== 'string') {
      throw unauthorized(ErrorCode.AccessTokenInvalid, 'Access token is invalid');
    }
    return payload as AccessTokenPayload;
  }
}
