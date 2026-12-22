import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import {
  ApiBadRequestError,
  ApiInternalError,
  ApiTooManyRequestsError,
  ApiUnauthorizedError,
} from '../swagger/api-responses';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { ListPlayersQueryDto } from './dto/list-players.query.dto';
import { PlayerResponseDto } from './dto/player-response.dto';
import { PlayersService } from './players.service';

@ApiTags('Players')
@ApiBearerAuth('access-token')
@Controller('players')
@UseGuards(JwtAuthGuard)
export class PlayersController {
  constructor(private readonly playersService: PlayersService) {}

  @Get()
  @ApiOperation({
    summary: 'List players',
    description:
      'Returns the shared player catalog sorted by display name. Filter by an eligible position.',
  })
  @ApiOkResponse({
    description: 'Matching players. Internal ratings are not included.',
    type: [PlayerResponseDto],
  })
  @ApiBadRequestError('Invalid position filter.')
  @ApiUnauthorizedError()
  @ApiTooManyRequestsError()
  @ApiInternalError()
  list(@Query() query: ListPlayersQueryDto) {
    return this.playersService.list(query.position);
  }
}
