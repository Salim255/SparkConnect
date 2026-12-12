/**
 * Stable, machine-readable error codes returned in the `code` field of every
 * error response. Clients should branch on these, never on `message`.
 */
export const ErrorCode = {
  // Generic
  BadRequest: 'BAD_REQUEST',
  ValidationFailed: 'VALIDATION_FAILED',
  NotFound: 'NOT_FOUND',
  Conflict: 'CONFLICT',
  Forbidden: 'FORBIDDEN',
  Unauthorized: 'UNAUTHORIZED',
  TooManyRequests: 'TOO_MANY_REQUESTS',
  InternalError: 'INTERNAL_ERROR',

  // Registration / login
  EmailAlreadyRegistered: 'EMAIL_ALREADY_REGISTERED',
  InvalidCredentials: 'INVALID_CREDENTIALS',
  AccountInactive: 'ACCOUNT_INACTIVE',

  // Access tokens
  AuthenticationRequired: 'AUTHENTICATION_REQUIRED',
  AccessTokenExpired: 'ACCESS_TOKEN_EXPIRED',
  AccessTokenInvalid: 'ACCESS_TOKEN_INVALID',

  // Refresh tokens / sessions
  RefreshTokenMissing: 'REFRESH_TOKEN_MISSING',
  RefreshTokenInvalid: 'REFRESH_TOKEN_INVALID',
  RefreshTokenExpired: 'REFRESH_TOKEN_EXPIRED',
  RefreshTokenRevoked: 'REFRESH_TOKEN_REVOKED',
  RefreshTokenReused: 'REFRESH_TOKEN_REUSED',
  RefreshTokenSuperseded: 'REFRESH_TOKEN_SUPERSEDED',
} as const;

export type ErrorCode = (typeof ErrorCode)[keyof typeof ErrorCode];
