import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiQuery,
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
import { CreateRoomDto } from './dto/create-room.dto';
import { JoinRoomDto } from './dto/join-room.dto';
import {
  LeaveRoomResponseDto,
  RoomDetailResponseDto,
  RoomListItemResponseDto,
  RoomStateResponseDto,
  RoomSummaryResponseDto,
} from './dto/room-response.dto';
import { RoomStateService } from './room-state.service';
import { ROOM_STATUSES, RoomStatus } from './room.types';
import { parseBooleanFilter, RoomsService } from './rooms.service';
import { UnprocessableEntityException } from '@nestjs/common';

@ApiTags('Rooms')
@ApiBearerAuth('access-token')
@Controller('rooms')
@UseGuards(JwtAuthGuard)
export class RoomsController {
  constructor(
    private readonly roomsService: RoomsService,
    private readonly roomStateService: RoomStateService,
  ) {}

  @Get()
  @ApiOperation({
    summary: 'List joinable rooms',
    description:
      'Lists up to 50 rooms that are not full, newest first. Defaults to public rooms only.',
  })
  @ApiQuery({
    name: 'status',
    required: false,
    enum: [...ROOM_STATUSES],
    description: 'Filter by room status.',
  })
  @ApiQuery({
    name: 'public',
    required: false,
    type: Boolean,
    description:
      'When true (default) only public rooms are returned. Accepts true, false, 1, or 0.',
  })
  @ApiOkResponse({ type: [RoomListItemResponseDto] })
  @ApiUnprocessableError('Invalid room status or public filter.')
  @ApiUnauthorizedError()
  @ApiTooManyRequestsError()
  @ApiInternalError()
  listRooms(
    @Query('status') status?: string,
    @Query('public') publicParam?: string,
  ) {
    if (status !== undefined && !isRoomStatus(status)) {
      throw new UnprocessableEntityException('Invalid room status');
    }

    const onlyPublic = parseBooleanFilter(publicParam, true, 'public');

    return this.roomsService.list({
      status: status,
      onlyPublic,
    });
  }

  @Post()
  @ApiOperation({
    summary: 'Create a room',
    description:
      'Creates a waiting room and joins the authenticated user as host with a budget of 50.',
  })
  @ApiCreatedResponse({ type: RoomSummaryResponseDto })
  @ApiBadRequestError()
  @ApiUnauthorizedError()
  @ApiConflictError('Could not generate a unique room code.')
  @ApiTooManyRequestsError()
  @ApiInternalError()
  createRoom(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateRoomDto,
  ) {
    return this.roomsService.createRoom(user.userId, dto);
  }

  @HttpCode(HttpStatus.OK)
  @Post('join')
  @ApiOperation({
    summary: 'Join a room by code',
    description:
      'Joins a waiting room. Idempotent when the authenticated user is already a member.',
  })
  @ApiOkResponse({ type: RoomSummaryResponseDto })
  @ApiBadRequestError()
  @ApiUnauthorizedError()
  @ApiNotFoundError('Room not found.')
  @ApiConflictError('Room is not accepting players or is full.')
  @ApiTooManyRequestsError()
  @ApiInternalError()
  joinRoom(@CurrentUser() user: AuthenticatedUser, @Body() dto: JoinRoomDto) {
    return this.roomsService.joinRoom(user.userId, dto);
  }

  @Get(':code')
  @ApiOperation({
    summary: 'Get room summary by code',
    description: 'Returns room metadata and current member count.',
  })
  @ApiParam({
    name: 'code',
    example: 'AB12C',
    description: '5-character room code (case-insensitive).',
  })
  @ApiOkResponse({ type: RoomDetailResponseDto })
  @ApiUnauthorizedError()
  @ApiNotFoundError('Room not found.')
  @ApiTooManyRequestsError()
  @ApiInternalError()
  getRoom(@Param('code') code: string) {
    return this.roomsService.getRoomByCode(code);
  }

  @Get(':code/state')
  @ApiOperation({
    summary: 'Get live room state',
    description:
      'Returns server time, membership and budgets, current and last auctions, your squad, and pool progress. Intended for initial page load and reconnection; use Socket.IO for live updates.',
  })
  @ApiParam({
    name: 'code',
    example: 'AB12C',
    description: '5-character room code (case-insensitive).',
  })
  @ApiOkResponse({ type: RoomStateResponseDto })
  @ApiUnauthorizedError()
  @ApiForbiddenError('You are not in this room.')
  @ApiNotFoundError('Room not found.')
  @ApiTooManyRequestsError()
  @ApiInternalError()
  getRoomState(
    @CurrentUser() user: AuthenticatedUser,
    @Param('code') code: string,
  ) {
    return this.roomStateService.getState(code, user.userId);
  }

  @HttpCode(HttpStatus.OK)
  @Post(':code/leave')
  @ApiOperation({
    summary: 'Leave a room',
    description:
      'Leaves a waiting room. If the host leaves, host ownership transfers to the longest-standing member; the room is deleted when empty. The last member leaving does not trigger result archiving.',
  })
  @ApiParam({
    name: 'code',
    example: 'AB12C',
    description: '5-character room code (case-insensitive).',
  })
  @ApiOkResponse({ type: LeaveRoomResponseDto })
  @ApiUnauthorizedError()
  @ApiForbiddenError('You are not in this room.')
  @ApiNotFoundError('Room not found.')
  @ApiConflictError('You can only leave a room while it is waiting.')
  @ApiTooManyRequestsError()
  @ApiInternalError()
  leaveRoom(
    @CurrentUser() user: AuthenticatedUser,
    @Param('code') code: string,
  ) {
    return this.roomsService.leaveRoom(user.userId, code);
  }
}

function isRoomStatus(value: string): value is RoomStatus {
  return (ROOM_STATUSES as readonly string[]).includes(value);
}
