import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class StartAuctionResponseDto {
  @ApiProperty({
    enum: ['active', 'finished', 'finalized'],
    description:
      'active: an auction is running (new or still within its timer); finalized: an expired active auction was awarded during this call; finished: no further player can be fielded and the game is over.',
    example: 'active',
  })
  status!: 'active' | 'finished' | 'finalized';

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Present when status is active or finalized.',
  })
  auction_id?: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Present only when a new auction was started.',
  })
  turn_user_id?: string;
}
