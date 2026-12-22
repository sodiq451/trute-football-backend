import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { RoomAccessService } from './room-access.service';

@Injectable()
export class RoomStateService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly roomAccess: RoomAccessService,
  ) {}

  async getState(code: string, userId: string) {
    const room = await this.roomAccess.findRoomByCodeOrThrow(code);
    const membership = await this.roomAccess.assertMember(room.id, userId);

    const [
      members,
      activeAuction,
      lastAuction,
      squad,
      auctionedCount,
      totalPlayers,
      squadCounts,
    ] = await Promise.all([
      this.roomAccess.getMembersOrdered(room.id),
      this.prisma.roomAuction.findFirst({
        where: { room_id: room.id, status: 'active' },
        include: {
          player: true,
          currentBidder: { include: { profile: true } },
          turnUser: { include: { profile: true } },
        },
      }),
      this.prisma.roomAuction.findFirst({
        where: {
          room_id: room.id,
          status: { in: ['sold', 'unsold'] },
        },
        orderBy: [{ ended_at: 'desc' }, { started_at: 'desc' }],
        include: {
          player: true,
          currentBidder: { include: { profile: true } },
        },
      }),
      this.prisma.squadPlayer.findMany({
        where: { room_id: room.id, user_id: userId },
        orderBy: [{ won_at: 'asc' }, { id: 'asc' }],
        include: { player: true },
      }),
      this.prisma.roomAuction.count({ where: { room_id: room.id } }),
      this.prisma.player.count(),
      this.prisma.squadPlayer.groupBy({
        by: ['user_id'],
        where: { room_id: room.id },
        _count: { _all: true },
      }),
    ]);

    const squadCountByUser = new Map(
      squadCounts.map((row) => [row.user_id, row._count._all]),
    );

    return {
      server_now: new Date(),
      room: {
        id: room.id,
        code: room.code,
        name: room.name,
        host_id: room.host_id,
        status: room.status,
        max_players: room.max_players,
      },
      me: {
        user_id: membership.user_id,
        budget: membership.budget,
      },
      members: members.map((member) => ({
        user_id: member.user_id,
        username: member.user.profile?.username ?? 'Player',
        budget: member.budget,
        squad_count: squadCountByUser.get(member.user_id) ?? 0,
        is_host: member.user_id === room.host_id,
        is_me: member.user_id === userId,
      })),
      active_auction: activeAuction
        ? {
            id: activeAuction.id,
            player: toPlayerSummary(activeAuction.player),
            current_bid: activeAuction.current_bid,
            current_bidder: activeAuction.current_bidder,
            current_bidder_name:
              activeAuction.currentBidder?.profile?.username ?? null,
            turn_user_id: activeAuction.turn_user_id,
            turn_user_name: activeAuction.turnUser?.profile?.username ?? null,
            started_at: activeAuction.started_at,
            ends_at: activeAuction.ends_at,
          }
        : null,
      last_auction: lastAuction
        ? {
            id: lastAuction.id,
            status: lastAuction.status,
            player: toPlayerSummary(lastAuction.player),
            current_bid: lastAuction.current_bid,
            current_bidder: lastAuction.current_bidder,
            current_bidder_name:
              lastAuction.currentBidder?.profile?.username ?? null,
            ended_at: lastAuction.ended_at,
          }
        : null,
      squad: squad.map((squadPlayer) => ({
        id: squadPlayer.id,
        player_id: squadPlayer.player_id,
        display_name: squadPlayer.player.display_name,
        club: squadPlayer.player.club,
        positions: squadPlayer.player.positions,
        price_paid: squadPlayer.price_paid,
        assigned_slot: squadPlayer.assigned_slot,
        won_at: squadPlayer.won_at,
      })),
      auctioned_count: auctionedCount,
      total_players: totalPlayers,
    };
  }
}

function toPlayerSummary(player: {
  id: string;
  display_name: string;
  club: string;
  positions: string[];
  starting_price: number;
}) {
  return {
    id: player.id,
    display_name: player.display_name,
    club: player.club,
    positions: player.positions,
    starting_price: player.starting_price,
  };
}
