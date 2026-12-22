import {
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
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
  ApiConflictError,
  ApiForbiddenError,
  ApiInternalError,
  ApiNotFoundError,
  ApiTooManyRequestsError,
  ApiUnauthorizedError,
} from '../swagger/api-responses';
import { CurrentUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import type { AuthenticatedUser } from '../auth/auth.types';
import {
  MatchResultResponseDto,
  RematchResponseDto,
} from './dto/match-response.dto';
import { MatchesService } from './matches.service';

@ApiTags('Matches')
@ApiBearerAuth('access-token')
@Controller('rooms')
@UseGuards(JwtAuthGuard)
export class MatchesController {
  constructor(private readonly matchesService: MatchesService) {}

  @Get(':code/result')
  @ApiOperation({
    summary: 'Get match result',
    description:
      'Generates and stores the deterministic match result on first call after the room status becomes finished, then returns the stored result on repeat calls. The home manager is the earliest joiner.',
  })
  @ApiParam({
    name: 'code',
    example: 'AB12C',
    description: '5-character room code (case-insensitive).',
  })
  @ApiOkResponse({ type: MatchResultResponseDto })
  @ApiUnauthorizedError()
  @ApiForbiddenError('You are not in this room.')
  @ApiNotFoundError('Room not found.')
  @ApiConflictError('The match has not ended yet, or the opponent is missing.')
  @ApiTooManyRequestsError()
  @ApiInternalError()
  getMatchResult(
    @CurrentUser() user: AuthenticatedUser,
    @Param('code') code: string,
  ) {
    return this.matchesService.getMatchResult(user.userId, code);
  }

  @HttpCode(HttpStatus.OK)
  @Post(':code/rematch')
  @ApiOperation({
    summary: 'Reset the room for a rematch',
    description:
      'For a finished room, archives the current result to match history once, clears auctions, bids, squads, and the current result, restores each manager budget to 50, and sets status to waiting. Idempotent for rooms that are not finished. Broadcasts room.status_changed and lobby updates.',
  })
  @ApiParam({
    name: 'code',
    example: 'AB12C',
    description: '5-character room code (case-insensitive).',
  })
  @ApiOkResponse({ type: RematchResponseDto })
  @ApiUnauthorizedError()
  @ApiForbiddenError('You are not in this room.')
  @ApiNotFoundError('Room not found.')
  @ApiTooManyRequestsError()
  @ApiInternalError()
  resetRoom(
    @CurrentUser() user: AuthenticatedUser,
    @Param('code') code: string,
  ) {
    return this.matchesService.resetRoom(user.userId, code);
  }
}
