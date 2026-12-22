import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsOptional, IsString, MaxLength } from 'class-validator';

export class CreateRoomDto {
  @ApiPropertyOptional({
    maxLength: 60,
    example: 'Friday Night Draft',
    description: 'Defaults to "Room".',
  })
  @IsOptional()
  @IsString()
  @MaxLength(60)
  name?: string;

  @ApiPropertyOptional({
    example: false,
    description: 'Private rooms are hidden from the public lobby list.',
  })
  @IsOptional()
  @IsBoolean()
  isPrivate?: boolean;

  @ApiPropertyOptional({
    example: false,
    description:
      'Alias of isPrivate for clients using snake_case. isPrivate takes precedence when both are supplied.',
  })
  @IsOptional()
  @IsBoolean()
  is_private?: boolean;
}
