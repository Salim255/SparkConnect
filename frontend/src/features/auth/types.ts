export type AccountStatus = 'active' | 'suspended' | 'deactivated';

export interface AuthUser {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  status: AccountStatus;
  createdAt: string;
  updatedAt: string;
}

/** Body returned by register, login and refresh. */
export interface AuthPayload {
  accessToken: string;
  tokenType: 'Bearer';
  expiresIn: number;
  user: AuthUser;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface RegisterInput {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
}

/** Why the current session ended; drives messaging on the sign-in page. */
export type SessionEndReason = 'logout' | 'expired';

/** Backend error codes the client reacts to. */
export const AuthErrorCode = {
  AccessTokenExpired: 'ACCESS_TOKEN_EXPIRED',
  AccessTokenInvalid: 'ACCESS_TOKEN_INVALID',
  AuthenticationRequired: 'AUTHENTICATION_REQUIRED',
  RefreshTokenSuperseded: 'REFRESH_TOKEN_SUPERSEDED',
  InvalidCredentials: 'INVALID_CREDENTIALS',
  EmailAlreadyRegistered: 'EMAIL_ALREADY_REGISTERED',
  AccountInactive: 'ACCOUNT_INACTIVE',
  ValidationFailed: 'VALIDATION_FAILED',
  TooManyRequests: 'TOO_MANY_REQUESTS',
} as const;
