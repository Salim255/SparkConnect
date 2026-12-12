import { Body, Controller, HttpCode, HttpStatus, Post, Req, Res } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCookieAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { ApiErrorDto } from '../common/dto/api-error.dto';
import { AppException } from '../common/errors/app.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { User } from '../users/entities/user.entity';
import { AuthService, AuthSession, ClientContext } from './auth.service';
import { AuthThrottle } from './decorators/auth-throttle.decorator';
import { CurrentUser } from './decorators/current-user.decorator';
import { Public } from './decorators/public.decorator';
import { AuthResponseDto } from './dto/auth-response.dto';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { RefreshCookieService } from './services/refresh-cookie.service';

@ApiTags('auth')
@ApiTooManyRequestsResponse({ type: ApiErrorDto, description: 'Rate limit exceeded' })
@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly cookies: RefreshCookieService,
  ) {}

  @Public()
  @AuthThrottle()
  @Post('register')
  @ApiOperation({ summary: 'Create an account and start a session' })
  @ApiCreatedResponse({ type: AuthResponseDto, description: 'Sets the HTTP-only refresh cookie' })
  @ApiBadRequestResponse({ type: ApiErrorDto })
  @ApiConflictResponse({ type: ApiErrorDto, description: 'EMAIL_ALREADY_REGISTERED' })
  async register(
    @Body() dto: RegisterDto,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<AuthResponseDto> {
    const session = await this.auth.register(dto, this.clientContext(request));
    return this.respondWithSession(response, session);
  }

  @Public()
  @AuthThrottle()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Sign in with email and password' })
  @ApiOkResponse({ type: AuthResponseDto, description: 'Sets the HTTP-only refresh cookie' })
  @ApiBadRequestResponse({ type: ApiErrorDto })
  @ApiUnauthorizedResponse({ type: ApiErrorDto, description: 'INVALID_CREDENTIALS' })
  @ApiForbiddenResponse({ type: ApiErrorDto, description: 'ACCOUNT_INACTIVE' })
  async login(
    @Body() dto: LoginDto,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<AuthResponseDto> {
    const session = await this.auth.login(dto, this.clientContext(request));
    return this.respondWithSession(response, session);
  }

  // Not under the strict auth limit: refresh runs on every page load and new
  // tab, and its 256-bit random token cannot be brute-forced. The general
  // per-IP limit still applies.
  @Public()
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiCookieAuth('refresh-cookie')
  @ApiOperation({
    summary: 'Rotate the refresh cookie and obtain a new access token',
    description: 'Also used on page load to restore a session from the HTTP-only cookie.',
  })
  @ApiOkResponse({ type: AuthResponseDto })
  @ApiUnauthorizedResponse({ type: ApiErrorDto, description: 'REFRESH_TOKEN_* codes' })
  async refresh(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<AuthResponseDto> {
    try {
      const session = await this.auth.refresh(
        this.cookies.read(request),
        this.clientContext(request),
      );
      return this.respondWithSession(response, session);
    } catch (error) {
      // A superseded token means a concurrent request already rotated the
      // cookie; clearing it here could delete the freshly issued one.
      const superseded =
        error instanceof AppException &&
        (error.getResponse() as { code?: string }).code === ErrorCode.RefreshTokenSuperseded;
      if (!superseded) this.cookies.clear(response);
      throw error;
    }
  }

  @Public()
  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiCookieAuth('refresh-cookie')
  @ApiOperation({ summary: 'End the current session (idempotent)' })
  @ApiNoContentResponse({ description: 'Session revoked and cookie cleared' })
  async logout(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    await this.auth.logout(this.cookies.read(request));
    this.cookies.clear(response);
  }

  @Post('logout-all')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'End every session for the current user' })
  @ApiNoContentResponse()
  @ApiUnauthorizedResponse({ type: ApiErrorDto })
  async logoutAll(
    @CurrentUser() user: User,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    await this.auth.logoutAll(user.id);
    this.cookies.clear(response);
  }

  private respondWithSession(response: Response, session: AuthSession): AuthResponseDto {
    this.cookies.set(response, session.refreshToken, session.refreshTokenExpiresAt);
    response.setHeader('Cache-Control', 'no-store');
    return {
      accessToken: session.accessToken,
      tokenType: 'Bearer',
      expiresIn: session.expiresIn,
      user: session.user,
    };
  }

  private clientContext(request: Request): ClientContext {
    return { userAgent: request.get('user-agent') ?? null };
  }
}
