import { Inject, Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { IsNull, Repository } from 'typeorm';
import { unauthorized } from '../../common/errors/app.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { authConfig, AuthConfig } from '../../config/configuration';
import { RefreshToken, RefreshTokenRevocationReason } from '../entities/refresh-token.entity';

export interface IssuedRefreshToken {
  /** Raw token value — only ever sent to the client in an HTTP-only cookie. */
  token: string;
  expiresAt: Date;
  record: RefreshToken;
}

export interface RotatedRefreshToken extends IssuedRefreshToken {
  userId: string;
}

const MAX_USER_AGENT_LENGTH = 255;

/**
 * Manages opaque refresh tokens with rotation and reuse detection.
 *
 * - Tokens are 256-bit random values; only their SHA-256 hash is stored.
 * - Each sign-in starts a token "family" (a session). Every refresh revokes
 *   the presented token and issues a successor in the same family.
 * - Presenting an already-rotated token outside a short grace window means
 *   it was replayed (likely stolen): the whole family is revoked.
 * - Within the grace window it is treated as a benign concurrent refresh
 *   (e.g. two tabs) and rejected without ending the session.
 */
@Injectable()
export class RefreshTokenService {
  private readonly logger = new Logger(RefreshTokenService.name);

  constructor(
    @InjectRepository(RefreshToken) private readonly tokens: Repository<RefreshToken>,
    @Inject(authConfig.KEY) private readonly config: AuthConfig,
  ) {}

  static hash(token: string): string {
    return createHash('sha256').update(token, 'utf8').digest('hex');
  }

  /** Issues a new token, starting a new family unless one is provided. */
  async issue(
    userId: string,
    options: { familyId?: string; userAgent?: string | null } = {},
  ): Promise<IssuedRefreshToken> {
    const token = randomBytes(32).toString('base64url');
    const expiresAt = new Date(Date.now() + this.config.refreshTokenTtlSeconds * 1000);

    const record = await this.tokens.save(
      this.tokens.create({
        userId,
        familyId: options.familyId ?? randomUUID(),
        tokenHash: RefreshTokenService.hash(token),
        expiresAt,
        revokedAt: null,
        revokedReason: null,
        replacedByTokenId: null,
        userAgent: options.userAgent ? options.userAgent.slice(0, MAX_USER_AGENT_LENGTH) : null,
      }),
    );

    return { token, expiresAt, record };
  }

  /**
   * Validates a presented token and exchanges it for a successor.
   * `isUserActive` lets the caller veto rotation for disabled accounts.
   */
  async rotate(
    rawToken: string,
    options: { userAgent?: string | null; isUserActive: (userId: string) => Promise<boolean> },
  ): Promise<RotatedRefreshToken> {
    const existing = await this.findByRawToken(rawToken);
    if (!existing) {
      throw unauthorized(
        ErrorCode.RefreshTokenInvalid,
        'Session is invalid. Please sign in again.',
      );
    }

    const now = new Date();

    if (existing.revokedAt) {
      throw await this.handleRevokedTokenPresented(existing, now);
    }

    if (existing.expiresAt.getTime() <= now.getTime()) {
      await this.revokeById(existing.id, RefreshTokenRevocationReason.Expired, now);
      throw unauthorized(
        ErrorCode.RefreshTokenExpired,
        'Session has expired. Please sign in again.',
      );
    }

    if (!(await options.isUserActive(existing.userId))) {
      await this.revokeFamily(existing.familyId, RefreshTokenRevocationReason.AccountInactive, now);
      throw unauthorized(
        ErrorCode.RefreshTokenRevoked,
        'Session is no longer valid. Please sign in again.',
      );
    }

    // Atomically claim the token: only one concurrent request can win.
    const claimed = await this.revokeById(existing.id, RefreshTokenRevocationReason.Rotated, now);
    if (!claimed) {
      throw unauthorized(
        ErrorCode.RefreshTokenSuperseded,
        'Session was refreshed by another request. Please retry.',
      );
    }

    const successor = await this.issue(existing.userId, {
      familyId: existing.familyId,
      userAgent: options.userAgent ?? existing.userAgent,
    });
    await this.tokens.update({ id: existing.id }, { replacedByTokenId: successor.record.id });

    return { ...successor, userId: existing.userId };
  }

  /** Revokes the whole session (family) the presented token belongs to. */
  async revokeSessionByRawToken(
    rawToken: string,
    reason: RefreshTokenRevocationReason,
  ): Promise<boolean> {
    const existing = await this.findByRawToken(rawToken);
    if (!existing) return false;
    await this.revokeFamily(existing.familyId, reason);
    return true;
  }

  /** Revokes every active session for a user. */
  async revokeAllForUser(userId: string, reason: RefreshTokenRevocationReason): Promise<number> {
    const result = await this.tokens.update(
      { userId, revokedAt: IsNull() },
      { revokedAt: new Date(), revokedReason: reason },
    );
    return result.affected ?? 0;
  }

  private findByRawToken(rawToken: string): Promise<RefreshToken | null> {
    if (!rawToken || rawToken.length > 256) return Promise.resolve(null);
    return this.tokens.findOne({ where: { tokenHash: RefreshTokenService.hash(rawToken) } });
  }

  private async handleRevokedTokenPresented(token: RefreshToken, now: Date) {
    if (token.revokedReason === RefreshTokenRevocationReason.Rotated && token.revokedAt) {
      const elapsedMs = now.getTime() - token.revokedAt.getTime();
      if (elapsedMs <= this.config.refreshTokenReuseGraceSeconds * 1000) {
        return unauthorized(
          ErrorCode.RefreshTokenSuperseded,
          'Session was refreshed by another request. Please retry.',
        );
      }

      this.logger.warn(
        `Refresh token reuse detected for user ${token.userId}; revoking session ${token.familyId}`,
      );
      await this.revokeFamily(token.familyId, RefreshTokenRevocationReason.ReuseDetected, now);
      return unauthorized(
        ErrorCode.RefreshTokenReused,
        'Session was revoked for your security. Please sign in again.',
      );
    }

    return unauthorized(ErrorCode.RefreshTokenRevoked, 'Session has ended. Please sign in again.');
  }

  /** Conditionally revokes a single token. Returns false if it was already revoked. */
  private async revokeById(
    id: string,
    reason: RefreshTokenRevocationReason,
    at = new Date(),
  ): Promise<boolean> {
    const result = await this.tokens.update(
      { id, revokedAt: IsNull() },
      { revokedAt: at, revokedReason: reason },
    );
    return (result.affected ?? 0) === 1;
  }

  private async revokeFamily(
    familyId: string,
    reason: RefreshTokenRevocationReason,
    at = new Date(),
  ): Promise<void> {
    await this.tokens.update(
      { familyId, revokedAt: IsNull() },
      { revokedAt: at, revokedReason: reason },
    );
  }
}
