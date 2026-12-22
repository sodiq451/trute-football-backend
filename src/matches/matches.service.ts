import { ConflictException, Injectable } from '@nestjs/common';
import { Prisma, RoomResult } from 'generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { RoomAccessService } from '../rooms/room-access.service';
import { GAME_CONSTANTS } from '../game/game.constants';
import { RealtimeService } from '../realtime/realtime.service';
import { RealtimeEvent } from '../realtime/realtime.events';
import { toRoomSummary } from '../rooms/room.presenter';
import { GoalScorer, MatchEnginePlayer } from './engine/match-engine.types';
import { MatchEngineService } from './engine/match-engine.service';

type SquadPlayerWithRating = Prisma.SquadPlayerGetPayload<{
  include: { player: { include: { rating: true } } };
}>;

@Injectable()
export class MatchesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly roomAccess: RoomAccessService,
    private readonly matchEngine: MatchEngineService,
    private readonly realtime: RealtimeService,
  ) {}

  async getMatchResult(userId: string, code: string) {
    return this.prisma.$transaction(async (tx) => {
      const room = await this.roomAccess.lockRoomByCode(tx, code);
      await this.roomAccess.assertMember(room.id, userId, tx);

      if (room.status !== 'finished') {
        throw new ConflictException('The match has not ended yet');
      }

      const existingResult = await tx.roomResult.findUnique({
        where: { room_id: room.id },
      });
      if (existingResult) {
        const usernames = await this.getUsernames(tx, [
          existingResult.home_user_id,
          existingResult.away_user_id,
        ]);
        return formatResultResponse(existingResult, usernames);
      }

      const members = await this.roomAccess.getMembersOrdered(room.id, tx);
      if (members.length < GAME_CONSTANTS.ROOM_CAPACITY) {
        throw new ConflictException('Opponent not found');
      }

      const home = members[0];
      const away = members[1];
      const homeName = home.user.profile?.username ?? 'Player';
      const awayName = away.user.profile?.username ?? 'Player';

      const squadRows = await tx.squadPlayer.findMany({
        where: { room_id: room.id },
        include: { player: { include: { rating: true } } },
      });

      const generated = this.matchEngine.generate({
        room_id: room.id,
        home: {
          user_id: home.user_id,
          username: homeName,
          players: toEnginePlayers(
            squadRows.filter((row) => row.user_id === home.user_id),
          ),
        },
        away: {
          user_id: away.user_id,
          username: awayName,
          players: toEnginePlayers(
            squadRows.filter((row) => row.user_id === away.user_id),
          ),
        },
      });

      const result = await tx.roomResult.create({
        data: {
          room_id: room.id,
          home_user_id: home.user_id,
          away_user_id: away.user_id,
          home_score: generated.home_score,
          away_score: generated.away_score,
          home_scorers: toInputJson(generated.home_scorers),
          away_scorers: toInputJson(generated.away_scorers),
          home_rating: generated.home_rating,
          away_rating: generated.away_rating,
          commentary: generated.commentary,
        },
      });
      const usernames = await this.getUsernames(tx, [
        home.user_id,
        away.user_id,
      ]);
      return formatResultResponse(result, usernames);
    });
  }

  async resetRoom(userId: string, code: string) {
    const outcome = await this.prisma.$transaction(async (tx) => {
      const room = await this.roomAccess.lockRoomByCode(tx, code);
      await this.roomAccess.assertMember(room.id, userId, tx);

      if (room.status !== 'finished') {
        return { room, changed: false };
      }

      const result = await tx.roomResult.findUnique({
        where: { room_id: room.id },
      });
      if (result) {
        await tx.matchHistory.create({
          data: {
            room_id: room.id,
            home_user_id: result.home_user_id,
            away_user_id: result.away_user_id,
            home_score: result.home_score,
            away_score: result.away_score,
            home_scorers: toInputJsonValue(result.home_scorers),
            away_scorers: toInputJsonValue(result.away_scorers),
            commentary: result.commentary,
            created_at: result.created_at,
          },
        });
      }

      await tx.roomBid.deleteMany({
        where: { room_id: room.id },
      });
      await tx.roomAuction.deleteMany({
        where: { room_id: room.id },
      });
      await tx.squadPlayer.deleteMany({
        where: { room_id: room.id },
      });
      await tx.roomResult.deleteMany({
        where: { room_id: room.id },
      });
      await tx.roomPlayer.updateMany({
        where: { room_id: room.id },
        data: { budget: GAME_CONSTANTS.BUDGET },
      });

      const updatedRoom = await tx.room.update({
        where: { id: room.id },
        data: { status: 'waiting' },
      });
      return { room: updatedRoom, changed: true };
    });

    if (outcome.changed) {
      this.realtime.emitToRoom(
        outcome.room.code,
        RealtimeEvent.RoomStatusChanged,
        {
          room_id: outcome.room.id,
          room_code: outcome.room.code,
          status: outcome.room.status,
        },
      );
      this.realtime.emitToLobby(RealtimeEvent.RoomUpdated, {
        room: toRoomSummary(outcome.room),
      });
    }

    return { status: outcome.room.status };
  }

  private async getUsernames(
    tx: Prisma.TransactionClient,
    userIds: string[],
  ): Promise<Map<string, string>> {
    const profiles = await tx.profile.findMany({
      where: { id: { in: [...new Set(userIds)] } },
      select: { id: true, username: true },
    });

    return new Map(profiles.map((profile) => [profile.id, profile.username]));
  }
}

function toEnginePlayers(
  squadRows: readonly SquadPlayerWithRating[],
): MatchEnginePlayer[] {
  return squadRows.map((squadRow) => ({
    user_id: squadRow.user_id,
    player_id: squadRow.player_id,
    display_name: squadRow.player.display_name,
    positions: squadRow.player.positions,
    rating: squadRow.player.rating
      ? Number(squadRow.player.rating.rating)
      : 5.0,
  }));
}

function formatResultResponse(
  result: RoomResult,
  usernames: Map<string, string>,
) {
  return {
    room_id: result.room_id,
    home_user_id: result.home_user_id,
    away_user_id: result.away_user_id,
    home_name: usernames.get(result.home_user_id) ?? 'Player',
    away_name: usernames.get(result.away_user_id) ?? 'Player',
    home_score: result.home_score,
    away_score: result.away_score,
    home_scorers: parseScorers(result.home_scorers),
    away_scorers: parseScorers(result.away_scorers),
    home_rating: toNullableNumber(result.home_rating),
    away_rating: toNullableNumber(result.away_rating),
    commentary: result.commentary,
    created_at: result.created_at,
  };
}

function parseScorers(value: Prisma.JsonValue): GoalScorer[] {
  if (!Array.isArray(value)) {
    return [];
  }

  const scorers: GoalScorer[] = [];
  for (const item of value) {
    if (typeof item !== 'object' || item === null || Array.isArray(item)) {
      continue;
    }

    const name = item.name;
    const minute = item.minute;
    if (
      typeof name === 'string' &&
      typeof minute === 'number' &&
      Number.isFinite(minute)
    ) {
      scorers.push({ name, minute });
    }
  }
  return scorers;
}

function toNullableNumber(value: Prisma.Decimal | null): number | null {
  return value === null ? null : Number(value);
}

function toInputJson(value: GoalScorer[]): Prisma.InputJsonValue {
  return value as unknown as Prisma.InputJsonValue;
}

function toInputJsonValue(value: Prisma.JsonValue): Prisma.InputJsonValue {
  return value as unknown as Prisma.InputJsonValue;
}
