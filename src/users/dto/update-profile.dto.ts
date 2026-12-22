import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';

export class UpdateProfileDto {
  @ApiPropertyOptional({
    maxLength: 60,
    example: 'Pro Manager',
    description:
      'Trimmed username; empty or whitespace-only values are rejected.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(60)
  username?: string;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    maxLength: 2048,
    example: 'https://example.com/avatar.png',
    description: 'Avatar image URL. Send null or an empty string to clear it.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(2048)
  avatar_url?: string | null;
}
