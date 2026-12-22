import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEmail,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

export class SignupDto {
  @ApiProperty({
    format: 'email',
    example: 'owner@example.com',
    maxLength: 254,
  })
  @IsEmail()
  @MaxLength(254)
  email!: string;

  @ApiProperty({
    format: 'password',
    minLength: 8,
    maxLength: 72,
    example: 'StrongPass123!',
  })
  @IsString()
  @MinLength(8)
  @MaxLength(72)
  password!: string;

  @ApiPropertyOptional({
    maxLength: 60,
    example: 'Pro Manager',
    description: 'Defaults to a username derived from the email address.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(60)
  username?: string;
}
