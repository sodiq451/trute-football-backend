import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, Room, RoomPlayer } from 'generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { normalizeRoomCode } from './room-code';

export type DbClient = Prisma.TransactionClient | PrismaService;

export type RoomMemberWithUser = Prisma.RoomPlayerGetPayload<{
  include: { user: { include: { profile: true } } };
}>;

@Injectable()
export class RoomAccessService {
  constructor(private readonly prisma: PrismaService) {}

  async findRoomByCodeOrThrow(code: string, client?: DbClient): Promise<Room> {
    const db = client ?? this.prisma;
    const room = await db.room.findUnique({
      where: { code: normalizeRoomCode(code) },
    });
    if (!room) {
      throw new NotFoundException('Room not found');
    }
    return room;
  }

  async findMembership(
    roomId: string,
    userId: string,
    client?: DbClient,
  ): Promise<RoomPlayer | null> {
    const db = client ?? this.prisma;
    return db.roomPlayer.findUnique({
      where: {
        room_id_user_id: { room_id: roomId, user_id: userId },
      },
    });
  }

  async assertMember(
    roomId: string,
    userId: string,
    client?: DbClient,
  ): Promise<RoomPlayer> {
    const membership = await this.findMembership(roomId, userId, client);
    if (!membership) {
      throw new ForbiddenException('You are not in this room');
    }
    return membership;
  }

  async lockRoomById(
    tx: Prisma.TransactionClient,
    roomId: string,
  ): Promise<Room> {
    const rows = await tx.$queryRaw<Room[]>`
      SELECT "id", "code", "name", "host_id", "max_players", "is_private",
             "status", "created_at", "updated_at"
      FROM "rooms"
      WHERE "id" = ${roomId}::uuid
      FOR UPDATE
    `;
    const room = rows[0];
    if (!room) {
      throw new NotFoundException('Room not found');
    }
    return room;
  }

  async lockRoomByCode(
    tx: Prisma.TransactionClient,
    code: string,
  ): Promise<Room> {
    const rows = await tx.$queryRaw<Room[]>`
      SELECT "id", "code", "name", "host_id", "max_players", "is_private",
             "status", "created_at", "updated_at"
      FROM "rooms"
      WHERE "code" = ${normalizeRoomCode(code)}
      FOR UPDATE
    `;
    const room = rows[0];
    if (!room) {
      throw new NotFoundException('Room not found');
    }
    return room;
  }

  async lockMembership(
    tx: Prisma.TransactionClient,
    roomId: string,
    userId: string,
  ): Promise<RoomPlayer> {
    const rows = await tx.$queryRaw<RoomPlayer[]>`
      SELECT "room_id", "user_id", "joined_at", "budget"
      FROM "room_players"
      WHERE "room_id" = ${roomId}::uuid
        AND "user_id" = ${userId}::uuid
      FOR UPDATE
    `;
    const membership = rows[0];
    if (!membership) {
      throw new ForbiddenException('You are not in this room');
    }
    return membership;
  }

  async lockAllMembers(
    tx: Prisma.TransactionClient,
    roomId: string,
  ): Promise<RoomPlayer[]> {
    return tx.$queryRaw<RoomPlayer[]>`
      SELECT "room_id", "user_id", "joined_at", "budget"
      FROM "room_players"
      WHERE "room_id" = ${roomId}::uuid
      ORDER BY "user_id" ASC
      FOR UPDATE
    `;
  }

  async getMembersOrdered(
    roomId: string,
    client?: DbClient,
  ): Promise<RoomMemberWithUser[]> {
    const db = client ?? this.prisma;
    return db.roomPlayer.findMany({
      where: { room_id: roomId },
      orderBy: [{ joined_at: 'asc' }, { user_id: 'asc' }],
      include: { user: { include: { profile: true } } },
    });
  }

  async getOtherMember(
    roomId: string,
    userId: string,
    client?: DbClient,
  ): Promise<RoomMemberWithUser | null> {
    const members = await this.getMembersOrdered(roomId, client);
    return members.find((member) => member.user_id !== userId) ?? null;
  }
}
