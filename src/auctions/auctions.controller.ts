import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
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
import { AuctionAwardResponseDto } from './dto/auction-award-response.dto';
import { BidResponseDto } from './dto/bid-response.dto';
import { PlaceBidDto } from './dto/place-bid.dto';
import { StartAuctionResponseDto } from './dto/start-auction-response.dto';
import { AuctionsService } from './auctions.service';

@ApiTags('Auctions')
@ApiBearerAuth('access-token')
@Controller()
@UseGuards(JwtAuthGuard)
export class AuctionsController {
  constructor(private readonly auctionsService: AuctionsService) {}

  @HttpCode(HttpStatus.OK)
  @Post('rooms/:id/start-auction')
  @ApiOperation({
    summary: 'Start or resume the next auction',
    description:
      'Returns active (existing active auction or newly started auction), finalized (an expired auction was awarded during this call), or finished (no remaining player can be fielded; the room is marked finished). Starting the first auction moves the room from waiting to playing. Changes are broadcast through Socket.IO.',
  })
  @ApiParam({ name: 'id', format: 'uuid', description: 'Room UUID.' })
  @ApiOkResponse({ type: StartAuctionResponseDto })
  @ApiBadRequestError('Invalid room UUID.')
  @ApiUnauthorizedError()
  @ApiForbiddenError('You are not in this room.')
  @ApiNotFoundError('Room not found.')
  @ApiConflictError(
    'Waiting for an opponent to join, or the room does not have exactly 2 managers.',
  )
  @ApiTooManyRequestsError()
  @ApiInternalError()
  startNextAuction(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) roomId: string,
  ) {
    return this.auctionsService.startNextAuction(user.userId, roomId);
  }

  @HttpCode(HttpStatus.OK)
  @Post('auctions/:id/bid')
  @ApiOperation({
    summary: 'Place a bid',
    description:
      'Places a bid on the active auction during the caller turn. Requires an active auction, a current turn that has not expired, an amount of at least current_bid + 1 within the caller budget, an open squad position, and an existing opponent. A successful bid transfers the turn and resets the 15-second timer.',
  })
  @ApiParam({ name: 'id', format: 'uuid', description: 'Auction UUID.' })
  @ApiOkResponse({ type: BidResponseDto })
  @ApiBadRequestError('Invalid auction UUID or request body.')
  @ApiUnauthorizedError()
  @ApiForbiddenError('It is not your turn.')
  @ApiNotFoundError('Auction or player not found.')
  @ApiConflictError(
    'Auction is not active, turn expired, bid too low, insufficient budget, already highest bidder, squad full, position filled, or opponent missing.',
  )
  @ApiUnprocessableError('Invalid bid amount.')
  @ApiTooManyRequestsError()
  @ApiInternalError()
  placeBid(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) auctionId: string,
    @Body() dto: PlaceBidDto,
  ) {
    return this.auctionsService.placeBid(user.userId, auctionId, dto.amount);
  }

  @HttpCode(HttpStatus.OK)
  @Post('auctions/:id/pass')
  @ApiOperation({
    summary: 'Pass on the current auction',
    description:
      'Pass is only allowed on the caller turn. The auction is awarded to the highest bidder when an opposing bid exists, otherwise to the other eligible manager as defined by pass rules, or marked unsold. Calling on an already ended auction returns an idempotent already response.',
  })
  @ApiParam({ name: 'id', format: 'uuid', description: 'Auction UUID.' })
  @ApiOkResponse({ type: AuctionAwardResponseDto })
  @ApiBadRequestError('Invalid auction UUID.')
  @ApiUnauthorizedError()
  @ApiForbiddenError('It is not your turn.')
  @ApiNotFoundError('Auction or player not found.')
  @ApiTooManyRequestsError()
  @ApiInternalError()
  passAuction(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) auctionId: string,
  ) {
    return this.auctionsService.passAuction(user.userId, auctionId);
  }

  @HttpCode(HttpStatus.OK)
  @Post('auctions/:id/finalize')
  @ApiOperation({
    summary: 'Finalize an expired auction',
    description:
      'Awards an active auction once its 15-second turn has expired, choosing the winner and final price with timeout rules. Calling on an already ended auction returns an idempotent already response.',
  })
  @ApiParam({ name: 'id', format: 'uuid', description: 'Auction UUID.' })
  @ApiOkResponse({ type: AuctionAwardResponseDto })
  @ApiBadRequestError('Invalid auction UUID.')
  @ApiUnauthorizedError()
  @ApiForbiddenError('You are not in this room.')
  @ApiNotFoundError('Auction or player not found.')
  @ApiConflictError('Auction has not ended yet.')
  @ApiTooManyRequestsError()
  @ApiInternalError()
  finalizeAuction(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) auctionId: string,
  ) {
    return this.auctionsService.finalizeAuction(user.userId, auctionId);
  }
}
