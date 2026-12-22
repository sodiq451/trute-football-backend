import {
  Body,
  Controller,
  Param,
  ParseUUIDPipe,
  Patch,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import {
  ApiBadRequestError,
  ApiConflictError,
  ApiForbiddenError,
  ApiInternalError,
  ApiNotFoundError,
  ApiTooManyRequestsError,
  ApiUnauthorizedError,
  ApiUnprocessableError,
} from '../swagger/api-responses';
import { CurrentUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import type { AuthenticatedUser } from '../auth/auth.types';
import { AssignSlotDto } from './dto/assign-slot.dto';
import { SquadSlotResponseDto } from './dto/squad-slot-response.dto';
import { SquadsService } from './squads.service';

@ApiTags('Squads')
@ApiBearerAuth('access-token')
@Controller('squads')
@UseGuards(JwtAuthGuard)
export class SquadsController {
  constructor(private readonly squadsService: SquadsService) {}

  @Patch(':squadId/slot')
  @ApiOperation({
    summary: 'Assign or clear a squad slot',
    description:
      'Assigns a formation slot to a player owned by the authenticated user. The slot must be valid for at least one of the player positions and must not be occupied by another player in the same squad. Send null or omit slot to clear the current assignment. Broadcasts squad.player_updated.',
  })
  @ApiParam({
    name: 'squadId',
    format: 'uuid',
    description: 'Squad player UUID.',
  })
  @ApiOkResponse({ type: SquadSlotResponseDto })
  @ApiBadRequestError()
  @ApiUnauthorizedError()
  @ApiForbiddenError('Not your player.')
  @ApiNotFoundError('Squad player not found.')
  @ApiConflictError('Slot is occupied.')
  @ApiUnprocessableError('Invalid slot or player cannot play in that slot.')
  @ApiTooManyRequestsError()
  @ApiInternalError()
  assignSlot(
    @CurrentUser() user: AuthenticatedUser,
    @Param('squadId', ParseUUIDPipe) squadId: string,
    @Body() dto: AssignSlotDto,
  ) {
    return this.squadsService.assignSlot(user.userId, squadId, dto.slot);
  }
}
