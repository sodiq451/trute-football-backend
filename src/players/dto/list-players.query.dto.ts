import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional } from 'class-validator';
import { PLAYER_POSITION_CODES } from '../../game/slots';
import type { PlayerPositionCode } from '../../game/slots';

export class ListPlayersQueryDto {
  @ApiPropertyOptional({
    enum: [...PLAYER_POSITION_CODES],
    description: 'Filter players eligible for this position.',
    example: 'CF',
  })
  @IsOptional()
  @IsIn(PLAYER_POSITION_CODES)
  position?: PlayerPositionCode;
}
