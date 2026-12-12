import { Injectable } from '@nestjs/common';
import { forbidden, unauthorized } from '../common/errors/app.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { AccountStatus } from '../users/account-status.enum';
import { UserResponseDto } from '../users/dto/user-response.dto';
import { User } from '../users/entities/user.entity';
import { UsersService } from '../users/users.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { RefreshTokenRevocationReason } from './entities/refresh-token.entity';
import { AccessTokenService } from './services/access-token.service';
import { PasswordService } from './services/password.service';
import { RefreshTokenService } from './services/refresh-token.service';

export interface AuthSession {
  user: UserResponseDto;
  accessToken: string;
  expiresIn: number;
  refreshToken: string;
  refreshTokenExpiresAt: Date;
}

export interface ClientContext {
  userAgent?: string | null;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly users: UsersService,
    private readonly passwords: PasswordService,
    private readonly accessTokens: AccessTokenService,
    private readonly refreshTokens: RefreshTokenService,
  ) {}

  async register(dto: RegisterDto, client: ClientContext): Promise<AuthSession> {
    const passwordHash = await this.passwords.hash(dto.password);
    const user = await this.users.create({
      firstName: dto.firstName,
      lastName: dto.lastName,
      email: dto.email,
      passwordHash,
    });
    return this.startSession(user, client);
  }

  async login(dto: LoginDto, client: ClientContext): Promise<AuthSession> {
    const user = await this.users.findByEmailWithPassword(dto.email);

    const passwordValid = user
      ? await this.passwords.verify(dto.password, user.passwordHash)
      : await this.passwords.verifyAgainstDummy(dto.password);

    if (!user || !passwordValid) {
      throw unauthorized(ErrorCode.InvalidCredentials, 'Email or password is incorrect');
    }
    if (user.status !== AccountStatus.Active) {
      throw forbidden(ErrorCode.AccountInactive, 'This account is not active');
    }

    return this.startSession(user, client);
  }

  async refresh(rawToken: string | undefined, client: ClientContext): Promise<AuthSession> {
    if (!rawToken) {
      throw unauthorized(ErrorCode.RefreshTokenMissing, 'No active session');
    }

    let activeUser: User | null = null;
    const rotated = await this.refreshTokens.rotate(rawToken, {
      userAgent: client.userAgent,
      isUserActive: async (userId) => {
        activeUser = await this.users.findById(userId);
        return activeUser?.status === AccountStatus.Active;
      },
    });

    const user = activeUser as User | null;
    if (!user) {
      // Unreachable: rotate() only succeeds after isUserActive returned true.
      throw unauthorized(
        ErrorCode.RefreshTokenInvalid,
        'Session is invalid. Please sign in again.',
      );
    }

    const access = await this.accessTokens.issue(user.id);
    return {
      user: UserResponseDto.fromEntity(user),
      accessToken: access.token,
      expiresIn: access.expiresIn,
      refreshToken: rotated.token,
      refreshTokenExpiresAt: rotated.expiresAt,
    };
  }

  /** Ends the current session. Idempotent: unknown or missing tokens are ignored. */
  async logout(rawToken: string | undefined): Promise<void> {
    if (!rawToken) return;
    await this.refreshTokens.revokeSessionByRawToken(rawToken, RefreshTokenRevocationReason.Logout);
  }

  /** Ends every session belonging to the user. */
  async logoutAll(userId: string): Promise<void> {
    await this.refreshTokens.revokeAllForUser(userId, RefreshTokenRevocationReason.LogoutAll);
  }

  private async startSession(user: User, client: ClientContext): Promise<AuthSession> {
    const [access, refresh] = await Promise.all([
      this.accessTokens.issue(user.id),
      this.refreshTokens.issue(user.id, { userAgent: client.userAgent }),
    ]);
    return {
      user: UserResponseDto.fromEntity(user),
      accessToken: access.token,
      expiresIn: access.expiresIn,
      refreshToken: refresh.token,
      refreshTokenExpiresAt: refresh.expiresAt,
    };
  }
}
