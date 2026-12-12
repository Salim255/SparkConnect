import { ValidationError } from '@nestjs/common';
import {
  flattenValidationErrors,
  validationExceptionFactory,
} from './validation-exception.factory';

describe('validation exception factory', () => {
  const nested: ValidationError = {
    property: 'profile',
    children: [
      { property: 'city', constraints: { isString: 'city must be a string' }, children: [] },
    ],
  };

  it('flattens nested errors into dotted field paths', () => {
    expect(
      flattenValidationErrors([
        { property: 'email', constraints: { isEmail: 'bad email' }, children: [] },
        nested,
      ]),
    ).toEqual([
      { field: 'email', messages: ['bad email'] },
      { field: 'profile.city', messages: ['city must be a string'] },
    ]);
  });

  it('produces a VALIDATION_FAILED exception', () => {
    const exception = validationExceptionFactory([nested]);
    expect(exception.getStatus()).toBe(400);
    expect(exception.getResponse()).toMatchObject({ code: 'VALIDATION_FAILED' });
  });
});
