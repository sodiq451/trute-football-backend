import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsString, Length } from 'class-validator';

export class JoinRoomDto {
  @ApiProperty({
    minLength: 5,
    maxLength: 5,
    example: 'AB12C',
    description: 'Room code; surrounding whitespace is trimmed.',
  })
  @Transform(({ value }): unknown => {
    const rawValue: unknown = value;
    return typeof rawValue === 'string' ? rawValue.trim() : rawValue;
  })
  @IsString()
  @Length(5, 5)
  code!: string;
}
