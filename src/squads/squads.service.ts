import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import type { SquadPlayer } from 'generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { isPlayerEligibleForSlot, isSlotCode } from '../game/slots';
import { isUniqueConstraintError } from '../common/utils/prisma-errors';
import { RealtimeService } from '../realtime/realtime.service';
import { RealtimeEvent } from '../realtime/realtime.events';

@Injectable()
export class SquadsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly realtime: RealtimeService,
  ) {}

  async assignSlot(
    userId: string,
    squadId: string,
    requestedSlot: string | null | undefined,
  ): Promise<{ id: string; assigned_slot: string | null }> {
    const squadPlayer = await this.prisma.squadPlayer.findUnique({
      where: { id: squadId },
      include: {
        player: { select: { positions: true } },
        room: { select: { code: true } },
      },
    });

    if (!squadPlayer) {
      throw new NotFoundException('Squad player not found');
    }
    if (squadPlayer.user_id !== userId) {
      throw new ForbiddenException('Not your player');
    }

    const slot =
      requestedSlot === null || requestedSlot === undefined
        ? null
        : requestedSlot;

    if (slot !== null) {
      if (!isSlotCode(slot)) {
        throw new UnprocessableEntityException('Invalid slot');
      }
      if (!isPlayerEligibleForSlot(squadPlayer.player.positions, slot)) {
        throw new UnprocessableEntityException(
          'Player cannot play in that slot',
        );
      }

      const occupiedSlot = await this.prisma.squadPlayer.findFirst({
        where: {
          room_id: squadPlayer.room_id,
          user_id: squadPlayer.user_id,
          assigned_slot: slot,
          id: { not: squadPlayer.id },
        },
        select: { id: true },
      });
      if (occupiedSlot) {
        throw new ConflictException('Slot is occupied');
      }
    }

    let updated: SquadPlayer;
    try {
      updated = await this.prisma.squadPlayer.update({
        where: { id: squadPlayer.id },
        data: { assigned_slot: slot },
      });
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        throw new ConflictException('Slot is occupied');
      }
      throw error;
    }

    this.realtime.emitToRoom(
      squadPlayer.room.code,
      RealtimeEvent.SquadPlayerUpdated,
      {
        room_id: updated.room_id,
        room_code: squadPlayer.room.code,
        squad_id: updated.id,
        player_id: updated.player_id,
        user_id: updated.user_id,
        assigned_slot: updated.assigned_slot,
      },
    );

    return {
      id: updated.id,
      assigned_slot: updated.assigned_slot,
    };
  }
}
