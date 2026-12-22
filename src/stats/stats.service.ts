import { Injectable } from '@nestjs/common';
import { Prisma } from 'generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';

interface MyStatsRow {
  played: number;
  wins: number;
  rank: number;
}

interface LeaderboardRow {
  rank: number;
  user_id: string;
  username: string;
  played: number;
  wins: number;
}

export interface LeaderboardEntry {
  rank: number;
  user_id: string;
  username: string;
  played: number;
  wins: number;
}

export interface MyStats {
  played: number;
  wins: number;
  rank: number;
}

const RANKED_STATS_CTE = Prisma.sql`
  WITH all_matches AS (
    SELECT "home_user_id" AS "user_id",
           "home_score" AS "goals_for",
           "away_score" AS "goals_against"
    FROM "room_results"
    UNION ALL
    SELECT "away_user_id",
           "away_score",
           "home_score"
    FROM "room_results"
    UNION ALL
    SELECT "home_user_id",
           "home_score",
           "away_score"
    FROM "match_history"
    UNION ALL
    SELECT "away_user_id",
           "away_score",
           "home_score"
    FROM "match_history"
  ),
  user_stats AS (
    SELECT "user_id",
           (COUNT(*))::int AS "played",
           (COUNT(*) FILTER (
             WHERE "goals_for" > "goals_against"
           ))::int AS "wins"
    FROM all_matches
    GROUP BY "user_id"
  ),
  ranked AS (
    SELECT s."user_id",
           COALESCE(p."username", 'Player') AS "username",
           s."played",
           s."wins",
           (ROW_NUMBER() OVER (
             ORDER BY s."wins" DESC,
                      s."played" DESC,
                      COALESCE(p."username", '') ASC,
                      s."user_id" ASC
           ))::int AS "rank"
    FROM user_stats s
    LEFT JOIN "profiles" p ON p."id" = s."user_id"
  )
`;

@Injectable()
export class StatsService {
  constructor(private readonly prisma: PrismaService) {}

  async getMyStats(userId: string): Promise<MyStats> {
    const rows = await this.prisma.$queryRaw<MyStatsRow[]>(
      Prisma.sql`
        ${RANKED_STATS_CTE}
        SELECT "played", "wins", "rank"
        FROM ranked
        WHERE "user_id" = ${userId}::uuid
      `,
    );

    const stats = rows[0];
    if (!stats) {
      return { played: 0, wins: 0, rank: 0 };
    }

    return {
      played: stats.played,
      wins: stats.wins,
      rank: stats.rank,
    };
  }

  async getLeaderboard(): Promise<LeaderboardEntry[]> {
    return this.prisma.$queryRaw<LeaderboardRow[]>(
      Prisma.sql`
        ${RANKED_STATS_CTE}
        SELECT "rank", "user_id", "username", "played", "wins"
        FROM ranked
        ORDER BY "rank" ASC
        LIMIT 16
      `,
    );
  }
}
