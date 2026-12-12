import { Inject, Injectable } from '@nestjs/common';
import type { CookieOptions, Request, Response } from 'express';
import { authConfig, AuthConfig } from '../../config/configuration';
import { REFRESH_COOKIE_PATH } from '../auth.constants';

/** Reads, writes and clears the HTTP-only refresh-token cookie. */
@Injectable()
export class RefreshCookieService {
  constructor(@Inject(authConfig.KEY) private readonly config: AuthConfig) {}

  get name(): string {
    return this.config.cookie.name;
  }

  read(request: Request): string | undefined {
    const cookies = request.cookies as Record<string, unknown> | undefined;
    const value = cookies?.[this.config.cookie.name];
    return typeof value === 'string' && value.length > 0 ? value : undefined;
  }

  set(response: Response, token: string, expiresAt: Date): void {
    response.cookie(this.config.cookie.name, token, {
      ...this.baseOptions(),
      expires: expiresAt,
    });
  }

  clear(response: Response): void {
    response.clearCookie(this.config.cookie.name, this.baseOptions());
  }

  private baseOptions(): CookieOptions {
    return {
      httpOnly: true,
      secure: this.config.cookie.secure,
      sameSite: this.config.cookie.sameSite,
      path: REFRESH_COOKIE_PATH,
      ...(this.config.cookie.domain ? { domain: this.config.cookie.domain } : {}),
    };
  }
}
