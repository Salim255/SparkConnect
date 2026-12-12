import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEmail, IsNotEmpty, IsString, Matches, MaxLength, MinLength } from 'class-validator';
import { MaxBytes } from '../../common/validation/max-bytes.decorator';
import { normalizeEmail, normalizeName } from '../../users/email.util';

/** Letters (any script), combining marks, spaces, apostrophes, hyphens and dots. */
export const NAME_PATTERN = /^\p{L}[\p{L}\p{M}' .-]*$/u;
/** At least one letter and one digit. */
export const PASSWORD_PATTERN = /^(?=.*\p{L})(?=.*\d).+$/u;

export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_BYTES = 72;

const trimName = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? normalizeName(value) : value;
const trimEmail = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? normalizeEmail(value) : value;

/*
 * Note: class-validator evaluates property decorators bottom-up, and the
 * global ValidationPipe uses `stopAtFirstError`. The most fundamental check
 * (presence/type) is therefore declared closest to each property so that it
 * is the message reported first.
 */
export class RegisterDto {
  @ApiProperty({ example: 'Ava', maxLength: 50 })
  @Transform(trimName)
  @Matches(NAME_PATTERN, { message: 'First name contains unsupported characters' })
  @MaxLength(50, { message: 'First name must be at most 50 characters' })
  @IsNotEmpty({ message: 'First name is required' })
  @IsString({ message: 'First name is required' })
  firstName: string;

  @ApiProperty({ example: 'Sterling', maxLength: 50 })
  @Transform(trimName)
  @Matches(NAME_PATTERN, { message: 'Last name contains unsupported characters' })
  @MaxLength(50, { message: 'Last name must be at most 50 characters' })
  @IsNotEmpty({ message: 'Last name is required' })
  @IsString({ message: 'Last name is required' })
  lastName: string;

  @ApiProperty({ example: 'ava.sterling@example.test', maxLength: 254 })
  @Transform(trimEmail)
  @IsEmail({}, { message: 'Email must be a valid email address' })
  @MaxLength(254, { message: 'Email must be at most 254 characters' })
  @IsNotEmpty({ message: 'Email is required' })
  @IsString({ message: 'Email is required' })
  email: string;

  @ApiProperty({
    example: 'Sunrise-Walks-42',
    minLength: PASSWORD_MIN_LENGTH,
    description: '8+ characters, at most 72 bytes, with at least one letter and one number',
  })
  @Matches(PASSWORD_PATTERN, {
    message: 'Password must contain at least one letter and one number',
  })
  @MaxBytes(PASSWORD_MAX_BYTES, { message: 'Password is too long' })
  @MinLength(PASSWORD_MIN_LENGTH, {
    message: `Password must be at least ${PASSWORD_MIN_LENGTH} characters`,
  })
  @IsString({ message: 'Password is required' })
  password: string;
}
