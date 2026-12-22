import { ApiProperty } from '@nestjs/swagger';

export class BidResponseDto {
  @ApiProperty({ format: 'uuid' })
  auction_id!: string;

  @ApiProperty({ example: 5, description: 'New highest bid.' })
  current_bid!: number;

  @ApiProperty({ format: 'uuid' })
  current_bidder!: string;

  @ApiProperty({ example: 'Pro Manager' })
  current_bidder_name!: string;

  @ApiProperty({
    format: 'uuid',
    description: 'User whose turn it is after this bid.',
  })
  turn_user_id!: string;

  @ApiProperty({
    format: 'date-time',
    description: 'When the new 15-second turn expires.',
  })
  ends_at!: string;
}
