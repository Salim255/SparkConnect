import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { ThrottlerException } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { STATUS_CODES } from 'node:http';
import { QueryFailedError } from 'typeorm';
import { ApiErrorDto } from '../dto/api-error.dto';
import { ValidationErrorDetail } from '../errors/app.exception';
import { ErrorCode } from '../errors/error-codes';

const DEFAULT_CODES: Partial<Record<number, ErrorCode>> = {
  [HttpStatus.BAD_REQUEST]: ErrorCode.BadRequest,
  [HttpStatus.UNAUTHORIZED]: ErrorCode.Unauthorized,
  [HttpStatus.FORBIDDEN]: ErrorCode.Forbidden,
  [HttpStatus.NOT_FOUND]: ErrorCode.NotFound,
  [HttpStatus.CONFLICT]: ErrorCode.Conflict,
  [HttpStatus.TOO_MANY_REQUESTS]: ErrorCode.TooManyRequests,
};

interface NormalizedError {
  status: number;
  code: ErrorCode;
  message: string;
  details?: ValidationErrorDetail[];
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

/**
 * Converts every thrown error into the single `ApiErrorDto` shape.
 * Unknown errors become a generic 500 so internals never leak to clients.
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const request = http.getRequest<Request>();
    const response = http.getResponse<Response>();

    const normalized = this.normalize(exception);

    if (normalized.status >= 500) {
      this.logger.error(
        `${request.method} ${request.originalUrl} failed`,
        exception instanceof Error ? exception.stack : String(exception),
      );
    }

    const body: ApiErrorDto = {
      statusCode: normalized.status,
      error: STATUS_CODES[normalized.status] ?? 'Error',
      code: normalized.code,
      message: normalized.message,
      ...(normalized.details ? { details: normalized.details } : {}),
      path: request.originalUrl,
      timestamp: new Date().toISOString(),
    };

    response.status(normalized.status).json(body);
  }

  private normalize(exception: unknown): NormalizedError {
    if (exception instanceof ThrottlerException) {
      return {
        status: HttpStatus.TOO_MANY_REQUESTS,
        code: ErrorCode.TooManyRequests,
        message: 'Too many requests. Please wait a moment and try again.',
      };
    }

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const payload = exception.getResponse();
      const fallbackCode =
        DEFAULT_CODES[status] ?? (status >= 500 ? ErrorCode.InternalError : ErrorCode.BadRequest);

      if (isRecord(payload)) {
        const code = typeof payload.code === 'string' ? (payload.code as ErrorCode) : fallbackCode;
        const rawMessage = payload.message;
        // Nest's built-in exceptions may carry an array of messages.
        const message = Array.isArray(rawMessage)
          ? rawMessage.join('; ')
          : typeof rawMessage === 'string'
            ? rawMessage
            : exception.message;
        const details = Array.isArray(payload.details)
          ? (payload.details as ValidationErrorDetail[])
          : undefined;
        return { status, code, message, details };
      }

      return {
        status,
        code: fallbackCode,
        message: typeof payload === 'string' ? payload : exception.message,
      };
    }

    if (
      exception instanceof QueryFailedError &&
      /UNIQUE constraint failed/i.test(exception.message)
    ) {
      return {
        status: HttpStatus.CONFLICT,
        code: ErrorCode.Conflict,
        message: 'Resource already exists',
      };
    }

    // express body-parser errors (malformed JSON, payload too large) carry a status.
    if (isRecord(exception) && typeof exception.status === 'number' && exception.status < 500) {
      return {
        status: exception.status,
        code: DEFAULT_CODES[exception.status] ?? ErrorCode.BadRequest,
        message: exception.status === 413 ? 'Request body too large' : 'Malformed request body',
      };
    }

    return {
      status: HttpStatus.INTERNAL_SERVER_ERROR,
      code: ErrorCode.InternalError,
      message: 'An unexpected error occurred',
    };
  }
}
