import { ApiProperty } from '@nestjs/swagger';
import { AccountStatus } from '../account-status.enum';
import { User } from '../entities/user.entity';

/**
 * Public representation of a user. Built by explicit mapping (an allow-list),
 * so sensitive columns such as the password hash can never leak even if they
 * are accidentally loaded on the entity.
 */
export class UserResponseDto {
  @ApiProperty({ format: 'uuid', example: '6f1c2d4e-8a9b-4c3d-9e2f-1a2b3c4d5e6f' })
  id: string;

  @ApiProperty({ example: 'Ava' })
  firstName: string;

  @ApiProperty({ example: 'Sterling' })
  lastName: string;

  @ApiProperty({ example: 'ava.sterling@example.test' })
  email: string;

  @ApiProperty({ enum: AccountStatus, example: AccountStatus.Active })
  status: AccountStatus;

  @ApiProperty({ example: '2026-01-01T12:00:00.000Z' })
  createdAt: string;

  @ApiProperty({ example: '2026-01-01T12:00:00.000Z' })
  updatedAt: string;

  static fromEntity(user: User): UserResponseDto {
    return {
      id: user.id,
      firstName: user.firstName,
      lastName: user.lastName,
      email: user.email,
      status: user.status,
      createdAt: user.createdAt.toISOString(),
      updatedAt: user.updatedAt.toISOString(),
    };
  }
}
