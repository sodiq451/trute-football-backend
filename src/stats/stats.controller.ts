import { Controller, Get, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import {
  ApiInternalError,
  ApiTooManyRequestsError,
  ApiUnauthorizedError,
} from '../swagger/api-responses';
import { CurrentUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import type { AuthenticatedUser } from '../auth/auth.types';
import {
  LeaderboardEntryResponseDto,
  MyStatsResponseDto,
} from './dto/stats-response.dto';
import { StatsService } from './stats.service';

@ApiTags('Stats')
@ApiBearerAuth('access-token')
@Controller()
@UseGuards(JwtAuthGuard)
export class StatsController {
  constructor(private readonly statsService: StatsService) {}

  @Get('me/stats')
  @ApiOperation({
    summary: 'Get personal statistics',
    description:
      'Aggregates completed matches across current room results and archived match history.',
  })
  @ApiOkResponse({ type: MyStatsResponseDto })
  @ApiUnauthorizedError()
  @ApiTooManyRequestsError()
  @ApiInternalError()
  getMyStats(@CurrentUser() user: AuthenticatedUser) {
    return this.statsService.getMyStats(user.userId);
  }

  @Get('leaderboard')
  @ApiOperation({
    summary: 'Get global leaderboard',
    description:
      'Returns the top 16 managers ranked by wins descending, games played descending, username ascending, then user id ascending.',
  })
  @ApiOkResponse({ type: [LeaderboardEntryResponseDto] })
  @ApiUnauthorizedError()
  @ApiTooManyRequestsError()
  @ApiInternalError()
  getLeaderboard() {
    return this.statsService.getLeaderboard();
  }
}
