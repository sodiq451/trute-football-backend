import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, RoomPlayer } from 'generated/prisma/client';
import { RoomAccessService } from '../rooms/room-access.service';
import { GAME_CONSTANTS } from '../game/game.constants';
import { chooseAutoSlot } from '../game/slots';
import {
  buildSquadState,
  canMemberSignPlayer,
  getOccupiedSlots,
  getSquadCount,
} from '../game/squad-state';
import { AwardOutcome, LockedAuction } from './auction.types';

@Injectable()
export class AuctionAwardService {
  constructor(private readonly roomAccess: RoomAccessService) {}

  async award(
    tx: Prisma.TransactionClient,
    auction: LockedAuction,
    intendedWinnerId: string | null,
    requestedPrice: number,
  ): Promise<AwardOutcome> {
    if (auction.status !== 'active') {
      return {
        response: {
          status: auction.status,
          auction_id: auction.id,
          already: true,
        },
        room_id: auction.room_id,
        room_code: auction.room_code,
        room_finished: false,
      };
    }

    const members = await this.roomAccess.lockAllMembers(tx, auction.room_id);
    const player = await tx.player.findUnique({
      where: { id: auction.player_id },
      select: { id: true, positions: true },
    });
    if (!player) {
      throw new NotFoundException('Player not found');
    }

    const squadRows = await tx.squadPlayer.findMany({
      where: { room_id: auction.room_id },
      select: { user_id: true, assigned_slot: true },
    });
    const squadState = buildSquadState(squadRows);

    const canSign = (
      member: RoomPlayer,
      minimumPrice: number,
      needsPosition: boolean,
    ): boolean => {
      if (member.budget < minimumPrice) {
        return false;
      }
      if (
        getSquadCount(squadState, member.user_id) >= GAME_CONSTANTS.SQUAD_SIZE
      ) {
        return false;
      }
      if (!needsPosition) {
        return true;
      }
      return canMemberSignPlayer(squadState, member.user_id, player.positions);
    };

    const basePrice = Math.max(1, requestedPrice);
    const intendedWinner = intendedWinnerId
      ? (members.find((member) => member.user_id === intendedWinnerId) ?? null)
      : null;
    const otherManager = intendedWinnerId
      ? (members.find((member) => member.user_id !== intendedWinnerId) ?? null)
      : null;

    const paidWinner = choosePaidWinner({
      intendedWinner,
      otherManager,
      basePrice,
      canSign,
    });

    const now = new Date();

    if (!paidWinner) {
      await tx.roomAuction.update({
        where: { id: auction.id },
        data: {
          status: 'unsold',
          current_bidder: null,
          turn_user_id: null,
          ended_at: now,
        },
      });
      const roomFinished = await this.finishIfGameOver(tx, auction.room_id);
      return {
        response: {
          status: 'unsold',
          auction_id: auction.id,
        },
        room_id: auction.room_id,
        room_code: auction.room_code,
        room_finished: roomFinished,
      };
    }

    const winner = paidWinner.winner;
    const finalPrice = paidWinner.price;
    const assignedSlot = chooseAutoSlot(
      player.positions,
      getOccupiedSlots(squadState, winner.user_id),
    );

    await tx.roomPlayer.update({
      where: {
        room_id_user_id: {
          room_id: auction.room_id,
          user_id: winner.user_id,
        },
      },
      data: { budget: winner.budget - finalPrice },
    });

    const squadPlayer = await tx.squadPlayer.create({
      data: {
        room_id: auction.room_id,
        player_id: player.id,
        user_id: winner.user_id,
        price_paid: finalPrice,
        assigned_slot: assignedSlot,
      },
    });

    await tx.roomAuction.update({
      where: { id: auction.id },
      data: {
        status: 'sold',
        current_bid: finalPrice,
        current_bidder: winner.user_id,
        turn_user_id: null,
        ended_at: now,
      },
    });

    const roomFinished = await this.finishIfGameOver(tx, auction.room_id);

    return {
      response: {
        status: 'sold',
        auction_id: auction.id,
        player_id: player.id,
        winner: winner.user_id,
        price: finalPrice,
        assigned_slot: assignedSlot,
      },
      room_id: auction.room_id,
      room_code: auction.room_code,
      sold: {
        squad_id: squadPlayer.id,
        room_id: auction.room_id,
        room_code: auction.room_code,
        player_id: player.id,
        user_id: winner.user_id,
        price_paid: finalPrice,
        assigned_slot: assignedSlot,
      },
      room_finished: roomFinished,
    };
  }

  async finishIfGameOver(
    tx: Prisma.TransactionClient,
    roomId: string,
  ): Promise<boolean> {
    const room = await tx.room.findUnique({
      where: { id: roomId },
      select: { status: true },
    });
    if (!room || room.status === 'finished') {
      return false;
    }

    const members = await tx.roomPlayer.findMany({
      where: { room_id: roomId },
      select: { user_id: true },
    });
    if (members.length === 0) {
      return false;
    }

    const squadRows = await tx.squadPlayer.findMany({
      where: { room_id: roomId },
      select: { user_id: true, assigned_slot: true },
    });
    const squadState = buildSquadState(squadRows);

    const allSquadsFull =
      members.length === GAME_CONSTANTS.ROOM_CAPACITY &&
      members.every(
        (member) =>
          getSquadCount(squadState, member.user_id) >=
          GAME_CONSTANTS.SQUAD_SIZE,
      );

    let gameOver = allSquadsFull;

    if (!gameOver) {
      const auctionedRows = await tx.roomAuction.findMany({
        where: { room_id: roomId },
        select: { player_id: true },
      });
      const auctionedPlayerIds = auctionedRows.map((row) => row.player_id);

      const remainingPlayers = await tx.player.findMany({
        where:
          auctionedPlayerIds.length > 0
            ? { id: { notIn: auctionedPlayerIds } }
            : undefined,
        select: { positions: true },
      });

      const someoneCanSignRemainingPlayer = remainingPlayers.some(
        (remainingPlayer) =>
          members.some((member) =>
            canMemberSignPlayer(
              squadState,
              member.user_id,
              remainingPlayer.positions,
            ),
          ),
      );

      gameOver = !someoneCanSignRemainingPlayer;
    }

    if (!gameOver) {
      return false;
    }

    await tx.room.update({
      where: { id: roomId },
      data: { status: 'finished' },
    });
    return true;
  }
}

interface PaidWinner {
  winner: RoomPlayer;
  price: number;
}

function choosePaidWinner(input: {
  intendedWinner: RoomPlayer | null;
  otherManager: RoomPlayer | null;
  basePrice: number;
  canSign: (
    member: RoomPlayer,
    minimumPrice: number,
    needsPosition: boolean,
  ) => boolean;
}): PaidWinner | null {
  const { intendedWinner, otherManager, basePrice, canSign } = input;

  if (intendedWinner && canSign(intendedWinner, basePrice, true)) {
    return { winner: intendedWinner, price: basePrice };
  }

  if (otherManager && canSign(otherManager, 1, true)) {
    return {
      winner: otherManager,
      price: Math.min(basePrice, otherManager.budget),
    };
  }

  if (intendedWinner && canSign(intendedWinner, 1, false)) {
    return {
      winner: intendedWinner,
      price: Math.min(basePrice, intendedWinner.budget),
    };
  }

  return null;
}
