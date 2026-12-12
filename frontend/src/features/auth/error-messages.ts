import { ApiError } from '../../lib/http';
import { AuthErrorCode } from './types';

/** Maps API failures to friendly, actionable copy for the auth forms. */
export function describeAuthError(error: unknown): string {
  if (!(error instanceof ApiError)) return 'Something went wrong. Please try again.';
  if (error.isNetworkError) return error.message;

  switch (error.code) {
    case AuthErrorCode.InvalidCredentials:
      return 'That email and password combination didn’t match. Please try again.';
    case AuthErrorCode.AccountInactive:
      return 'This account isn’t active right now. Please contact support.';
    case AuthErrorCode.EmailAlreadyRegistered:
      return 'An account with this email already exists.';
    case AuthErrorCode.TooManyRequests:
      return 'Too many attempts. Please wait a minute before trying again.';
    case AuthErrorCode.ValidationFailed:
      return 'Please check the highlighted fields.';
    default:
      return error.status >= 500
        ? 'SparkConnect is having trouble right now. Please try again shortly.'
        : error.message;
  }
}
