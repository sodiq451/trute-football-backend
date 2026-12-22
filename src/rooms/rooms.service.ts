import {
  ConflictException,
  Injectable,
  UnprocessableEntityException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { GAME_CONSTANTS } from '../game/game.constants';
import { isUniqueConstraintError } from '../common/utils/prisma-errors';
import { RealtimeService } from '../realtime/realtime.service';
import { RealtimeEvent } from '../realtime/realtime.events';
import { RoomAccessService } from './room-access.service';
import { generateRoomCode, normalizeRoomCode } from './room-code';
import { RoomListRow, RoomSummary, toRoomSummary } from './room.presenter';
import { RoomStatus } from './room.types';
import { CreateRoomDto } from './dto/create-room.dto';
import { JoinRoomDto } from './dto/join-room.dto';

const MAX_CODE_GENERATION_ATTEMPTS = 5;

@Injectable()
export class RoomsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly roomAccess: RoomAccessService,
    private readonly realtime: RealtimeService,
  ) {}

  async list(filters: {
    status?: RoomStatus;
    onlyPublic: boolean;
  }): Promise<RoomListRow[]> {
    const status = filters.status ?? null;

    return this.prisma.$queryRaw<RoomListRow[]>`
      SELECT r."id", r."code", r."name", r."host_id", r."max_players",
             r."is_private", r."status", r."created_at", r."updated_at",
             COUNT(rp."user_id")::int AS "member_count",
             p."username" AS "host_username"
      FROM "rooms" r
      LEFT JOIN "room_players" rp ON rp."room_id" = r."id"
      LEFT JOIN "profiles" p ON p."id" = r."host_id"
      WHERE (${status}::text IS NULL OR r."status" = ${status}::text)
        AND (${filters.onlyPublic}::boolean = false OR r."is_private" = false)
      GROUP BY r."id", p."username"
      HAVING COUNT(rp."user_id") < r."max_players"
      ORDER BY r."created_at" DESC
      LIMIT 50
    `;
  }

  async createRoom(userId: string, dto: CreateRoomDto): Promise<RoomSummary> {
    const name = dto.name?.trim() || 'Room';
    const isPrivate = dto.isPrivate ?? dto.is_private ?? false;

    for (
      let attempt = 0;
      attempt < MAX_CODE_GENERATION_ATTEMPTS;
      attempt += 1
    ) {
      const code = generateRoomCode();

      try {
        const room = await this.prisma.$transaction(async (tx) => {
          const createdRoom = await tx.room.create({
            data: {
              code,
              name,
              host_id: userId,
              max_players: GAME_CONSTANTS.ROOM_CAPACITY,
              is_private: isPrivate,
              status: 'waiting',
            },
          });

          await tx.roomPlayer.create({
            data: {
              room_id: createdRoom.id,
              user_id: userId,
              budget: GAME_CONSTANTS.BUDGET,
            },
          });

          return createdRoom;
        });

        const summary = toRoomSummary(room);
        this.realtime.emitToLobby(RealtimeEvent.RoomCreated, {
          room: summary,
        });
        this.realtime.emitToRoom(room.code, RealtimeEvent.MembershipJoined, {
          room_id: room.id,
          room_code: room.code,
          user_id: userId,
        });
        return summary;
      } catch (error) {
        if (isUniqueConstraintError(error)) {
          continue;
        }
        throw error;
      }
    }

    throw new ConflictException('Could not create a room. Please try again.');
  }

  async joinRoom(userId: string, dto: JoinRoomDto): Promise<RoomSummary> {
    const code = normalizeRoomCode(dto.code);

    const outcome = await this.prisma.$transaction(async (tx) => {
      const room = await this.roomAccess.lockRoomByCode(tx, code);

      const existingMembership = await tx.roomPlayer.findUnique({
        where: {
          room_id_user_id: { room_id: room.id, user_id: userId },
        },
      });
      if (existingMembership) {
        return { room, joined: false };
      }

      if (room.status !== 'waiting') {
        throw new ConflictException('Room is not accepting players');
      }

      const memberCount = await tx.roomPlayer.count({
        where: { room_id: room.id },
      });
      if (memberCount >= room.max_players) {
        throw new ConflictException('Room is full');
      }

      await tx.roomPlayer.create({
        data: {
          room_id: room.id,
          user_id: userId,
          budget: GAME_CONSTANTS.BUDGET,
        },
      });

      return { room, joined: true };
    });

    if (outcome.joined) {
      const summary = toRoomSummary(outcome.room);
      this.realtime.emitToRoom(
        outcome.room.code,
        RealtimeEvent.MembershipJoined,
        {
          room_id: outcome.room.id,
          room_code: outcome.room.code,
          user_id: userId,
        },
      );
      this.realtime.emitToLobby(RealtimeEvent.RoomUpdated, {
        room: summary,
      });
    }

    return toRoomSummary(outcome.room);
  }

  async leaveRoom(userId: string, code: string): Promise<{ success: boolean }> {
    const normalizedCode = normalizeRoomCode(code);

    const outcome = await this.prisma.$transaction(async (tx) => {
      const room = await this.roomAccess.lockRoomByCode(tx, normalizedCode);
      await this.roomAccess.lockMembership(tx, room.id, userId);

      if (room.status !== 'waiting') {
        throw new ConflictException(
          'You can only leave a room while it is waiting',
        );
      }

      await tx.roomPlayer.delete({
        where: {
          room_id_user_id: { room_id: room.id, user_id: userId },
        },
      });

      if (room.host_id !== userId) {
        return { room, removed: false };
      }

      const remainingMembers = await this.roomAccess.getMembersOrdered(
        room.id,
        tx,
      );
      const nextHost = remainingMembers[0];

      if (!nextHost) {
        await tx.room.delete({ where: { id: room.id } });
        return { room, removed: true };
      }

      const updatedRoom = await tx.room.update({
        where: { id: room.id },
        data: { host_id: nextHost.user_id },
      });
      return { room: updatedRoom, removed: false };
    });

    this.realtime.emitToRoom(outcome.room.code, RealtimeEvent.MembershipLeft, {
      room_id: outcome.room.id,
      room_code: outcome.room.code,
      user_id: userId,
    });

    if (outcome.removed) {
      this.realtime.emitToLobby(RealtimeEvent.RoomRemoved, {
        room_id: outcome.room.id,
        room_code: outcome.room.code,
      });
      this.realtime.emitToRoom(outcome.room.code, RealtimeEvent.RoomRemoved, {
        room_id: outcome.room.id,
        room_code: outcome.room.code,
      });
    } else {
      this.realtime.emitToLobby(RealtimeEvent.RoomUpdated, {
        room: toRoomSummary(outcome.room),
      });
    }

    return { success: true };
  }

  async getRoomByCode(code: string) {
    const room = await this.roomAccess.findRoomByCodeOrThrow(code);
    const memberCount = await this.prisma.roomPlayer.count({
      where: { room_id: room.id },
    });

    return {
      ...toRoomSummary(room),
      member_count: memberCount,
    };
  }
}

export function parseBooleanFilter(
  value: string | undefined,
  defaultValue: boolean,
  fieldName: string,
): boolean {
  if (value === undefined) {
    return defaultValue;
  }

  const normalized = value.trim().toLowerCase();
  if (normalized === 'true' || normalized === '1') {
    return true;
  }
  if (normalized === 'false' || normalized === '0') {
    return false;
  }

  throw new UnprocessableEntityException(`${fieldName} must be true or false`);
}
