import { ApiProperty } from '@nestjs/swagger';
import { PLAYER_POSITION_CODES } from '../../game/slots';

export class PlayerSummaryDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'Lionel Messi' })
  display_name!: string;

  @ApiProperty({ example: 'Inter Miami' })
  club!: string;

  @ApiProperty({
    type: [String],
    enum: [...PLAYER_POSITION_CODES],
    example: ['RW', 'CF'],
    description: 'Positions the player is eligible to play.',
  })
  positions!: string[];

  @ApiProperty({ example: 10 })
  starting_price!: number;
}

export class PlayerResponseDto extends PlayerSummaryDto {
  @ApiProperty({ example: 'lionel-messi' })
  slug!: string;

  @ApiProperty({ example: 'Lionel Andres Messi' })
  full_name!: string;

  @ApiProperty({ format: 'date-time' })
  created_at!: string;
}
