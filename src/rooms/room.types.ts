export const ROOM_STATUSES = ['waiting', 'playing', 'finished'] as const;

export type RoomStatus = (typeof ROOM_STATUSES)[number];
