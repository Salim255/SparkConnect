import { HttpException, HttpStatus } from '@nestjs/common';
import { ErrorCode } from './error-codes';

export interface ValidationErrorDetail {
  field: string;
  messages: string[];
}

export interface AppExceptionBody {
  code: ErrorCode;
  message: string;
  details?: ValidationErrorDetail[];
}

/**
 * HttpException carrying a stable error code. Throw this (or a helper below)
 * from services; the global filter turns it into the standard error shape.
 */
export class AppException extends HttpException {
  constructor(
    status: HttpStatus,
    code: ErrorCode,
    message: string,
    details?: ValidationErrorDetail[],
  ) {
    const body: AppExceptionBody = { code, message, ...(details ? { details } : {}) };
    super(body, status);
  }
}

export const unauthorized = (code: ErrorCode, message: string) =>
  new AppException(HttpStatus.UNAUTHORIZED, code, message);
export const forbidden = (code: ErrorCode, message: string) =>
  new AppException(HttpStatus.FORBIDDEN, code, message);
export const conflict = (code: ErrorCode, message: string) =>
  new AppException(HttpStatus.CONFLICT, code, message);
export const notFound = (code: ErrorCode, message: string) =>
  new AppException(HttpStatus.NOT_FOUND, code, message);
