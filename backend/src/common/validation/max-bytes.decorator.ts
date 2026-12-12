import { ValidateBy, ValidationOptions, buildMessage } from 'class-validator';

/**
 * Validates the UTF-8 byte length of a string. bcrypt only considers the
 * first 72 bytes of a password, so longer inputs are rejected outright.
 */
export function MaxBytes(max: number, options?: ValidationOptions): PropertyDecorator {
  return ValidateBy(
    {
      name: 'maxBytes',
      constraints: [max],
      validator: {
        validate: (value: unknown) =>
          typeof value === 'string' && Buffer.byteLength(value, 'utf8') <= max,
        defaultMessage: buildMessage(
          (prefix) => `${prefix}$property must be at most $constraint1 bytes long`,
          options,
        ),
      },
    },
    options,
  );
}
