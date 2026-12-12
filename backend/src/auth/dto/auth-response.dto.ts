import { ApiProperty } from '@nestjs/swagger';
import { UserResponseDto } from '../../users/dto/user-response.dto';

/**
 * Returned by register, login and refresh. The refresh token itself is never
 * in the body: it is set as an HTTP-only cookie.
 */
export class AuthResponseDto {
  @ApiProperty({ description: 'Short-lived JWT. Keep it in memory only.' })
  accessToken: string;

  @ApiProperty({ example: 'Bearer' })
  tokenType: 'Bearer';

  @ApiProperty({ example: 900, description: 'Access-token lifetime in seconds' })
  expiresIn: number;

  @ApiProperty({ type: UserResponseDto })
  user: UserResponseDto;
}
