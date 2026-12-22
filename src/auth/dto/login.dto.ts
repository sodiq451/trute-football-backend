import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsString, MaxLength, MinLength } from 'class-validator';

export class LoginDto {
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
    minLength: 1,
    maxLength: 72,
    example: 'StrongPass123!',
  })
  @IsString()
  @MinLength(1)
  @MaxLength(72)
  password!: string;
}
