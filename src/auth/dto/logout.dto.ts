import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MinLength } from 'class-validator';

export class LogoutDto {
  @ApiPropertyOptional({
    description:
      'Refresh token to revoke. Omit to revoke every active refresh token for the authenticated user.',
  })
  @IsOptional()
  @IsString()
  @MinLength(1)
  refresh_token?: string;
}
