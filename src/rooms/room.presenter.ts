import type { Room } from 'generated/prisma/client';

export interface RoomSummary {
  id: string;
  code: string;
  name: string;
  host_id: string;
  max_players: number;
  is_private: boolean;
  status: string;
  created_at: Date;
  updated_at: Date;
}

export interface RoomListRow extends RoomSummary {
  member_count: number;
  host_username: string | null;
}

export function toRoomSummary(room: Room): RoomSummary {
  return {
    id: room.id,
    code: room.code,
    name: room.name,
    host_id: room.host_id,
    max_players: room.max_players,
    is_private: room.is_private,
    status: room.status,
    created_at: room.created_at,
    updated_at: room.updated_at,
  };
}
