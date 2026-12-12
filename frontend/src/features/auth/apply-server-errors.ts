import type { FieldValues, Path, UseFormSetError } from 'react-hook-form';
import { ApiError } from '../../lib/http';
import { AuthErrorCode } from './types';

/**
 * Copies field-level validation errors from the API onto the form.
 * Returns true when at least one field error was applied.
 */
export function applyServerFieldErrors<T extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<T>,
  knownFields: readonly Path<T>[],
): boolean {
  if (!(error instanceof ApiError) || error.code !== AuthErrorCode.ValidationFailed) return false;
  let applied = false;
  for (const detail of error.details) {
    if ((knownFields as readonly string[]).includes(detail.field)) {
      setError(detail.field as Path<T>, { type: 'server', message: detail.messages[0] });
      applied = true;
    }
  }
  return applied;
}
