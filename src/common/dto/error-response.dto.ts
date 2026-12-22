import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class ErrorResponseDto {
  @ApiProperty({ example: 400, description: 'HTTP status code.' })
  statusCode!: number;

  @ApiProperty({
    description: 'Human-readable error message or validation message list.',
    oneOf: [
      { type: 'string', example: 'Room not found' },
      {
        type: 'array',
        items: { type: 'string' },
        example: ['email must be an email'],
      },
    ],
  })
  message!: string | string[];

  @ApiPropertyOptional({
    example: 'Bad Request',
    description: 'HTTP status text supplied by NestJS.',
  })
  error?: string;
}
