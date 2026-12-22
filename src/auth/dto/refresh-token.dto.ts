import { ApiProperty } from '@nestjs/swagger';
import { IsString, MinLength } from 'class-validator';

export class RefreshTokenDto {
  @ApiProperty({
    description: 'Refresh token returned by signup, login, refresh, or OAuth.',
  })
  @IsString()
  @MinLength(1)
  refresh_token!: string;
}
