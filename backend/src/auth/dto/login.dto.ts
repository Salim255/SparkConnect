import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEmail, IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { normalizeEmail } from '../../users/email.util';

export class LoginDto {
  @ApiProperty({ example: 'ava.sterling@example.test' })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? normalizeEmail(value) : value,
  )
  @IsEmail({}, { message: 'Email must be a valid email address' })
  @MaxLength(254)
  @IsNotEmpty({ message: 'Email is required' })
  @IsString({ message: 'Email is required' })
  email: string;

  @ApiProperty({ example: 'Sunrise-Walks-42' })
  // Generous upper bound only to reject absurd payloads; policy is enforced at registration.
  @MaxLength(1024)
  @IsNotEmpty({ message: 'Password is required' })
  @IsString({ message: 'Password is required' })
  password: string;
}
