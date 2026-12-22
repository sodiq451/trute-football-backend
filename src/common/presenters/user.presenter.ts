import { Prisma } from 'generated/prisma/client';

export type UserWithProfile = Prisma.UserGetPayload<{
  include: { profile: true };
}>;

export interface PublicProfile {
  id: string;
  username: string;
  avatar_url: string | null;
  games_played: number;
  wins: number;
  rank: number;
  created_at: Date;
  updated_at: Date;
}

export interface PublicUser {
  id: string;
  email: string;
  created_at: Date;
  updated_at: Date;
  profile: PublicProfile | null;
}

export function toPublicUser(user: UserWithProfile): PublicUser {
  return {
    id: user.id,
    email: user.email,
    created_at: user.created_at,
    updated_at: user.updated_at,
    profile: user.profile
      ? {
          id: user.profile.id,
          username: user.profile.username,
          avatar_url: user.profile.avatar_url,
          games_played: user.profile.games_played,
          wins: user.profile.wins,
          rank: user.profile.rank,
          created_at: user.profile.created_at,
          updated_at: user.profile.updated_at,
        }
      : null,
  };
}
