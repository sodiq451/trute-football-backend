import { ApiProperty } from '@nestjs/swagger';
import { ROOM_STATUSES } from '../room.types';
import type { RoomStatus } from '../room.types';
import { SLOT_CODES } from '../../game/slots';
import { PlayerSummaryDto } from '../../players/dto/player-response.dto';

export class RoomSummaryResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'AB12C', minLength: 5, maxLength: 5 })
  code!: string;

  @ApiProperty({ example: 'Friday Night Draft' })
  name!: string;

  @ApiProperty({ format: 'uuid' })
  host_id!: string;

  @ApiProperty({ example: 2 })
  max_players!: number;

  @ApiProperty({ example: false })
  is_private!: boolean;

  @ApiProperty({ enum: [...ROOM_STATUSES], example: 'waiting' })
  status!: RoomStatus;

  @ApiProperty({ format: 'date-time' })
  created_at!: string;

  @ApiProperty({ format: 'date-time' })
  updated_at!: string;
}

export class RoomListItemResponseDto extends RoomSummaryResponseDto {
  @ApiProperty({ example: 1 })
  member_count!: number;

  @ApiProperty({
    type: String,
    nullable: true,
    example: 'Pro Manager',
  })
  host_username!: string | null;
}

export class RoomDetailResponseDto extends RoomSummaryResponseDto {
  @ApiProperty({ example: 1 })
  member_count!: number;
}

export class LeaveRoomResponseDto {
  @ApiProperty({ example: true })
  success!: boolean;
}

export class RoomStateRoomDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'AB12C' })
  code!: string;

  @ApiProperty({ example: 'Friday Night Draft' })
  name!: string;

  @ApiProperty({ format: 'uuid' })
  host_id!: string;

  @ApiProperty({ enum: [...ROOM_STATUSES], example: 'playing' })
  status!: RoomStatus;

  @ApiProperty({ example: 2 })
  max_players!: number;
}

export class RoomStateMeDto {
  @ApiProperty({ format: 'uuid' })
  user_id!: string;

  @ApiProperty({ example: 50, description: 'Remaining budget.' })
  budget!: number;
}

export class RoomStateMemberDto {
  @ApiProperty({ format: 'uuid' })
  user_id!: string;

  @ApiProperty({ example: 'Pro Manager' })
  username!: string;

  @ApiProperty({ example: 50 })
  budget!: number;

  @ApiProperty({ example: 0 })
  squad_count!: number;

  @ApiProperty({ example: true })
  is_host!: boolean;

  @ApiProperty({ example: true })
  is_me!: boolean;
}

export class RoomStateActiveAuctionDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ type: PlayerSummaryDto })
  player!: PlayerSummaryDto;

  @ApiProperty({ example: 0 })
  current_bid!: number;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  current_bidder!: string | null;

  @ApiProperty({ type: String, nullable: true })
  current_bidder_name!: string | null;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  turn_user_id!: string | null;

  @ApiProperty({ type: String, nullable: true })
  turn_user_name!: string | null;

  @ApiProperty({ format: 'date-time' })
  started_at!: string;

  @ApiProperty({ format: 'date-time' })
  ends_at!: string;
}

export class RoomStateLastAuctionDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ enum: ['sold', 'unsold'], example: 'sold' })
  status!: string;

  @ApiProperty({ type: PlayerSummaryDto })
  player!: PlayerSummaryDto;

  @ApiProperty({ example: 12 })
  current_bid!: number;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  current_bidder!: string | null;

  @ApiProperty({ type: String, nullable: true })
  current_bidder_name!: string | null;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  ended_at!: string | null;
}

export class RoomStateSquadPlayerDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  player_id!: string;

  @ApiProperty({ example: 'Lionel Messi' })
  display_name!: string;

  @ApiProperty({ example: 'Inter Miami' })
  club!: string;

  @ApiProperty({ type: [String], example: ['RW', 'CF'] })
  positions!: string[];

  @ApiProperty({ example: 12 })
  price_paid!: number;

  @ApiProperty({
    type: String,
    enum: [...SLOT_CODES],
    nullable: true,
    example: 'rw',
  })
  assigned_slot!: string | null;

  @ApiProperty({ format: 'date-time' })
  won_at!: string;
}

export class RoomStateResponseDto {
  @ApiProperty({
    format: 'date-time',
    description: 'Server clock used to render auction countdowns.',
  })
  server_now!: string;

  @ApiProperty({ type: RoomStateRoomDto })
  room!: RoomStateRoomDto;

  @ApiProperty({ type: RoomStateMeDto })
  me!: RoomStateMeDto;

  @ApiProperty({ type: [RoomStateMemberDto] })
  members!: RoomStateMemberDto[];

  @ApiProperty({
    type: RoomStateActiveAuctionDto,
    nullable: true,
  })
  active_auction!: RoomStateActiveAuctionDto | null;

  @ApiProperty({
    type: RoomStateLastAuctionDto,
    nullable: true,
  })
  last_auction!: RoomStateLastAuctionDto | null;

  @ApiProperty({ type: [RoomStateSquadPlayerDto] })
  squad!: RoomStateSquadPlayerDto[];

  @ApiProperty({
    example: 0,
    description: 'Number of auctions already created in this room.',
  })
  auctioned_count!: number;

  @ApiProperty({
    example: 112,
    description: 'Total players in the shared player pool.',
  })
  total_players!: number;
}
