import { HttpStatus, ValidationError } from '@nestjs/common';
import { AppException, ValidationErrorDetail } from '../errors/app.exception';
import { ErrorCode } from '../errors/error-codes';

/** Flattens nested class-validator errors into `{ field, messages }` pairs. */
export function flattenValidationErrors(
  errors: ValidationError[],
  parentPath = '',
): ValidationErrorDetail[] {
  return errors.flatMap((error) => {
    const field = parentPath ? `${parentPath}.${error.property}` : error.property;
    const own: ValidationErrorDetail[] = error.constraints
      ? [{ field, messages: Object.values(error.constraints) }]
      : [];
    return [...own, ...flattenValidationErrors(error.children ?? [], field)];
  });
}

export function validationExceptionFactory(errors: ValidationError[]): AppException {
  return new AppException(
    HttpStatus.BAD_REQUEST,
    ErrorCode.ValidationFailed,
    'Request validation failed',
    flattenValidationErrors(errors),
  );
}
