import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { SLOT_CODES } from '../../game/slots';

export class AuctionAwardResponseDto {
  @ApiProperty({
    enum: ['sold', 'unsold'],
    description:
      'sold: the player was assigned; unsold: no manager could sign the player.',
    example: 'sold',
  })
  status!: 'sold' | 'unsold';

  @ApiProperty({ format: 'uuid' })
  auction_id!: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Present on a freshly sold auction.',
  })
  player_id?: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Present on a freshly sold auction.',
  })
  winner?: string;

  @ApiPropertyOptional({
    example: 5,
    description: 'Final price paid on a freshly sold auction.',
  })
  price?: number;

  @ApiPropertyOptional({
    type: String,
    enum: [...SLOT_CODES],
    nullable: true,
    description: 'Automatically assigned squad slot on a freshly sold auction.',
  })
  assigned_slot?: string | null;

  @ApiPropertyOptional({
    example: true,
    description:
      'Present and true when the auction had already ended before this request, making the operation idempotent.',
  })
  already?: boolean;
}
