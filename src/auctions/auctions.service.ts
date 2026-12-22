import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { randomInt } from 'node:crypto';
import { Prisma } from 'generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { RoomAccessService } from '../rooms/room-access.service';
import { GAME_CONSTANTS } from '../game/game.constants';
import { canFieldPlayer, toOccupiedSlotSet } from '../game/slots';
import { buildSquadState, canMemberSignPlayer } from '../game/squad-state';
import { RealtimeService } from '../realtime/realtime.service';
import { RealtimeEvent } from '../realtime/realtime.events';
import { AuctionAwardService } from './auction-award.service';
import { choosePassWinner, chooseTimeoutWinner } from './auction-winner';
import { AwardOutcome, LockedAuction } from './auction.types';

type StartAuctionResponse =
  | { status: 'finished' }
  | { status: 'active'; auction_id: string; turn_user_id?: string }
  | { status: 'finalized'; auction_id: string };

type StartAuctionOutcome =
  | {
      kind: 'finished';
      response: { status: 'finished' };
      room_id: string;
      room_code: string;
      room_finalized: boolean;
    }
  | {
      kind: 'active';
      response: { status: 'active'; auction_id: string };
      room_id: string;
      room_code: string;
    }
  | {
      kind: 'finalized';
      response: { status: 'finalized'; auction_id: string };
      award: AwardOutcome;
    }
  | {
      kind: 'started';
      response: {
        status: 'active';
        auction_id: string;
        turn_user_id: string;
      };
      started: {
        room_id: string;
        room_code: string;
        auction_id: string;
        player_id: string;
        turn_user_id: string;
        ends_at: Date;
      };
      new_room_status: string | null;
    };

export interface BidResponse {
  auction_id: string;
  current_bid: number;
  current_bidder: string;
  current_bidder_name: string;
  turn_user_id: string;
  ends_at: Date;
}

@Injectable()
export class AuctionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly roomAccess: RoomAccessService,
    private readonly awardService: AuctionAwardService,
    private readonly realtime: RealtimeService,
  ) {}

  async startNextAuction(
    userId: string,
    roomId: string,
  ): Promise<StartAuctionResponse> {
    const outcome = await this.prisma.$transaction(
      async (tx): Promise<StartAuctionOutcome> => {
        const room = await this.roomAccess.lockRoomById(tx, roomId);
        await this.roomAccess.assertMember(room.id, userId, tx);

        if (room.status === 'finished') {
          return {
            kind: 'finished',
            response: { status: 'finished' },
            room_id: room.id,
            room_code: room.code,
            room_finalized: false,
          };
        }

        const activeAuction = await this.lockActiveAuction(tx, roomId);
        if (activeAuction) {
          if (Date.now() < activeAuction.ends_at.getTime()) {
            return {
              kind: 'active',
              response: {
                status: 'active',
                auction_id: activeAuction.id,
              },
              room_id: room.id,
              room_code: room.code,
            };
          }

          const members = await this.roomAccess.getMembersOrdered(roomId, tx);
          const winnerId = chooseTimeoutWinner(
            activeAuction,
            members.map((member) => member.user_id),
          );
          const award = await this.awardService.award(
            tx,
            activeAuction,
            winnerId,
            Math.max(1, activeAuction.current_bid),
          );
          return {
            kind: 'finalized',
            response: {
              status: 'finalized',
              auction_id: activeAuction.id,
            },
            award,
          };
        }

        const members = await this.roomAccess.getMembersOrdered(roomId, tx);
        if (members.length < GAME_CONSTANTS.ROOM_CAPACITY) {
          throw new ConflictException('Waiting for an opponent to join');
        }
        if (members.length > GAME_CONSTANTS.ROOM_CAPACITY) {
          throw new ConflictException('This game is for 2 players');
        }

        const gameAlreadyOver = await this.awardService.finishIfGameOver(
          tx,
          roomId,
        );
        if (gameAlreadyOver) {
          return {
            kind: 'finished',
            response: { status: 'finished' },
            room_id: room.id,
            room_code: room.code,
            room_finalized: true,
          };
        }

        const auctionedRows = await tx.roomAuction.findMany({
          where: { room_id: roomId },
          select: { player_id: true },
        });
        const auctionedPlayerIds = auctionedRows.map((row) => row.player_id);
        const availablePlayers = await tx.player.findMany({
          where:
            auctionedPlayerIds.length > 0
              ? { id: { notIn: auctionedPlayerIds } }
              : undefined,
          select: { id: true, positions: true },
        });
        const squadRows = await tx.squadPlayer.findMany({
          where: { room_id: roomId },
          select: { user_id: true, assigned_slot: true },
        });
        const squadState = buildSquadState(squadRows);

        const fieldablePlayers = availablePlayers.filter((player) =>
          members.some((member) =>
            canMemberSignPlayer(squadState, member.user_id, player.positions),
          ),
        );

        if (fieldablePlayers.length === 0) {
          await tx.room.update({
            where: { id: roomId },
            data: { status: 'finished' },
          });
          return {
            kind: 'finished',
            response: { status: 'finished' },
            room_id: room.id,
            room_code: room.code,
            room_finalized: true,
          };
        }

        const lotIndex = auctionedRows.length;
        const starter = members[lotIndex % members.length];
        const selectedPlayer =
          fieldablePlayers[randomInt(0, fieldablePlayers.length)];
        const startedAt = new Date();
        const endsAt = new Date(
          startedAt.getTime() + GAME_CONSTANTS.TURN_SECONDS * 1000,
        );

        const auction = await tx.roomAuction.create({
          data: {
            room_id: roomId,
            player_id: selectedPlayer.id,
            status: 'active',
            current_bid: 0,
            current_bidder: null,
            turn_user_id: starter.user_id,
            started_at: startedAt,
            ends_at: endsAt,
          },
        });

        let newRoomStatus: string | null = null;
        if (room.status === 'waiting') {
          await tx.room.update({
            where: { id: roomId },
            data: { status: 'playing' },
          });
          newRoomStatus = 'playing';
        }

        return {
          kind: 'started',
          response: {
            status: 'active',
            auction_id: auction.id,
            turn_user_id: starter.user_id,
          },
          started: {
            room_id: roomId,
            room_code: room.code,
            auction_id: auction.id,
            player_id: selectedPlayer.id,
            turn_user_id: starter.user_id,
            ends_at: endsAt,
          },
          new_room_status: newRoomStatus,
        };
      },
      { maxWait: 5000, timeout: 15000 },
    );

    this.emitStartOutcome(outcome);
    return outcome.response;
  }

  async placeBid(
    userId: string,
    auctionId: string,
    amount: number,
  ): Promise<BidResponse> {
    if (!Number.isInteger(amount) || amount <= 0) {
      throw new UnprocessableEntityException('Invalid bid');
    }

    const outcome = await this.prisma.$transaction(async (tx) => {
      const auction = await this.lockAuction(tx, auctionId);

      if (auction.status !== 'active') {
        throw new ConflictException('Auction is not active');
      }
      if (auction.turn_user_id !== userId) {
        throw new ForbiddenException('It is not your turn');
      }

      const now = new Date();
      if (now.getTime() >= auction.ends_at.getTime()) {
        throw new ConflictException('Turn has expired');
      }

      const membership = await this.roomAccess.lockMembership(
        tx,
        auction.room_id,
        userId,
      );

      const minimumBid = Math.max(
        1,
        auction.current_bid + GAME_CONSTANTS.MIN_BID_INCREMENT,
      );
      if (amount < minimumBid) {
        throw new ConflictException(`Bid must be at least ${minimumBid}`);
      }
      if (amount > membership.budget) {
        throw new ConflictException('Not enough budget');
      }
      if (auction.current_bidder === userId) {
        throw new ConflictException('You already hold the highest bid');
      }

      const squadRows = await tx.squadPlayer.findMany({
        where: { room_id: auction.room_id, user_id: userId },
        select: { assigned_slot: true },
      });
      if (squadRows.length >= GAME_CONSTANTS.SQUAD_SIZE) {
        throw new ConflictException('Your squad is full');
      }

      const player = await tx.player.findUnique({
        where: { id: auction.player_id },
        select: { positions: true },
      });
      if (!player) {
        throw new NotFoundException('Player not found');
      }

      const occupiedSlots = toOccupiedSlotSet(
        squadRows.map((row) => row.assigned_slot),
      );
      if (!canFieldPlayer(player.positions, occupiedSlots)) {
        throw new ConflictException('You already have this position filled');
      }

      const opponent = await this.roomAccess.getOtherMember(
        auction.room_id,
        userId,
        tx,
      );
      if (!opponent) {
        throw new ConflictException('Opponent not found');
      }

      const endsAt = new Date(
        now.getTime() + GAME_CONSTANTS.TURN_SECONDS * 1000,
      );

      await tx.roomAuction.update({
        where: { id: auction.id },
        data: {
          current_bid: amount,
          current_bidder: userId,
          turn_user_id: opponent.user_id,
          ends_at: endsAt,
        },
      });

      await tx.roomBid.create({
        data: {
          auction_id: auction.id,
          room_id: auction.room_id,
          user_id: userId,
          amount,
        },
      });

      const bidderName = await this.getUsername(tx, userId);

      return {
        response: {
          auction_id: auction.id,
          current_bid: amount,
          current_bidder: userId,
          current_bidder_name: bidderName,
          turn_user_id: opponent.user_id,
          ends_at: endsAt,
        } satisfies BidResponse,
        room_id: auction.room_id,
        room_code: auction.room_code,
      };
    });

    this.realtime.emitToRoom(outcome.room_code, RealtimeEvent.AuctionUpdated, {
      room_id: outcome.room_id,
      room_code: outcome.room_code,
      ...outcome.response,
    });

    return outcome.response;
  }

  async passAuction(userId: string, auctionId: string) {
    const outcome = await this.prisma.$transaction(async (tx) => {
      const auction = await this.lockAuction(tx, auctionId);

      if (auction.status !== 'active') {
        return this.awardService.award(tx, auction, null, 1);
      }
      if (auction.turn_user_id !== userId) {
        throw new ForbiddenException('It is not your turn');
      }

      const members = await this.roomAccess.getMembersOrdered(
        auction.room_id,
        tx,
      );
      const winnerId = choosePassWinner(
        auction,
        userId,
        members.map((member) => member.user_id),
      );

      return this.awardService.award(
        tx,
        auction,
        winnerId,
        Math.max(1, auction.current_bid),
      );
    });

    this.emitAwardOutcome(outcome);
    return outcome.response;
  }

  async finalizeAuction(userId: string, auctionId: string) {
    const outcome = await this.prisma.$transaction(async (tx) => {
      const auction = await this.lockAuction(tx, auctionId);
      await this.roomAccess.assertMember(auction.room_id, userId, tx);

      if (auction.status !== 'active') {
        return this.awardService.award(tx, auction, null, 1);
      }
      if (Date.now() < auction.ends_at.getTime()) {
        throw new ConflictException('Auction has not ended yet');
      }

      const members = await this.roomAccess.getMembersOrdered(
        auction.room_id,
        tx,
      );
      const winnerId = chooseTimeoutWinner(
        auction,
        members.map((member) => member.user_id),
      );

      return this.awardService.award(
        tx,
        auction,
        winnerId,
        Math.max(1, auction.current_bid),
      );
    });

    this.emitAwardOutcome(outcome);
    return outcome.response;
  }

  private async lockAuction(
    tx: Prisma.TransactionClient,
    auctionId: string,
  ): Promise<LockedAuction> {
    const rows = await tx.$queryRaw<LockedAuction[]>`
      SELECT a."id", a."room_id", a."player_id", a."status",
             a."current_bid", a."current_bidder", a."turn_user_id",
             a."started_at", a."ends_at", a."ended_at",
             r."code" AS "room_code"
      FROM "room_auctions" a
      JOIN "rooms" r ON r."id" = a."room_id"
      WHERE a."id" = ${auctionId}::uuid
      FOR UPDATE OF a
    `;
    const auction = rows[0];
    if (!auction) {
      throw new NotFoundException('Auction not found');
    }
    return auction;
  }

  private async lockActiveAuction(
    tx: Prisma.TransactionClient,
    roomId: string,
  ): Promise<LockedAuction | null> {
    const rows = await tx.$queryRaw<LockedAuction[]>`
      SELECT a."id", a."room_id", a."player_id", a."status",
             a."current_bid", a."current_bidder", a."turn_user_id",
             a."started_at", a."ends_at", a."ended_at",
             r."code" AS "room_code"
      FROM "room_auctions" a
      JOIN "rooms" r ON r."id" = a."room_id"
      WHERE a."room_id" = ${roomId}::uuid
        AND a."status" = 'active'
      FOR UPDATE OF a
    `;
    return rows[0] ?? null;
  }

  private async getUsername(
    tx: Prisma.TransactionClient,
    userId: string,
  ): Promise<string> {
    const profile = await tx.profile.findUnique({
      where: { id: userId },
      select: { username: true },
    });
    return profile?.username ?? 'Player';
  }

  private emitStartOutcome(outcome: StartAuctionOutcome): void {
    if (outcome.kind === 'finalized') {
      this.emitAwardOutcome(outcome.award);
      return;
    }

    if (outcome.kind === 'started') {
      this.realtime.emitToRoom(
        outcome.started.room_code,
        RealtimeEvent.AuctionStarted,
        {
          room_id: outcome.started.room_id,
          room_code: outcome.started.room_code,
          auction_id: outcome.started.auction_id,
          player_id: outcome.started.player_id,
          current_bid: 0,
          turn_user_id: outcome.started.turn_user_id,
          ends_at: outcome.started.ends_at,
        },
      );

      if (outcome.new_room_status) {
        this.emitRoomStatusChanged(
          outcome.started.room_id,
          outcome.started.room_code,
          outcome.new_room_status,
        );
      }
      return;
    }

    if (outcome.kind === 'finished' && outcome.room_finalized) {
      this.emitRoomStatusChanged(
        outcome.room_id,
        outcome.room_code,
        'finished',
      );
    }
  }

  private emitAwardOutcome(outcome: AwardOutcome): void {
    if ('already' in outcome.response) {
      return;
    }

    if (outcome.sold) {
      this.realtime.emitToRoom(
        outcome.room_code,
        RealtimeEvent.SquadPlayerAdded,
        {
          ...outcome.sold,
          auction_id: outcome.response.auction_id,
        },
      );
    }

    const endedPayload: Record<string, unknown> = {
      room_id: outcome.room_id,
      room_code: outcome.room_code,
      auction_id: outcome.response.auction_id,
      status: outcome.response.status,
    };

    if ('winner' in outcome.response) {
      endedPayload.player_id = outcome.response.player_id;
      endedPayload.winner = outcome.response.winner;
      endedPayload.price = outcome.response.price;
      endedPayload.assigned_slot = outcome.response.assigned_slot;
    }

    this.realtime.emitToRoom(
      outcome.room_code,
      RealtimeEvent.AuctionEnded,
      endedPayload,
    );

    if (outcome.room_finished) {
      this.emitRoomStatusChanged(
        outcome.room_id,
        outcome.room_code,
        'finished',
      );
    }
  }

  private emitRoomStatusChanged(
    roomId: string,
    roomCode: string,
    status: string,
  ): void {
    this.realtime.emitToRoom(roomCode, RealtimeEvent.RoomStatusChanged, {
      room_id: roomId,
      room_code: roomCode,
      status,
    });
    this.realtime.emitToLobby(RealtimeEvent.RoomUpdated, {
      room_id: roomId,
      room_code: roomCode,
      status,
    });
  }
}
