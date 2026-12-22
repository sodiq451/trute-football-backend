import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';
import { SLOT_CODES } from '../../game/slots';

export class AssignSlotDto {
  @ApiPropertyOptional({
    type: String,
    enum: [...SLOT_CODES],
    nullable: true,
    example: 'rw',
    description:
      'Formation slot to assign. Omit or send null to clear the current assignment.',
  })
  @IsOptional()
  @IsString()
  slot?: string | null;
}
