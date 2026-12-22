import { ApiProperty } from '@nestjs/swagger';
import { SLOT_CODES } from '../../game/slots';

export class SquadSlotResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({
    type: String,
    enum: [...SLOT_CODES],
    nullable: true,
    example: 'rw',
    description: 'Assigned formation slot, or null when unassigned.',
  })
  assigned_slot!: string | null;
}
