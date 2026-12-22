export const RealtimeEvent = {
  RoomCreated: 'room.created',
  RoomUpdated: 'room.updated',
  RoomRemoved: 'room.removed',
  MembershipJoined: 'membership.joined',
  MembershipLeft: 'membership.left',
  AuctionStarted: 'auction.started',
  AuctionUpdated: 'auction.updated',
  AuctionEnded: 'auction.ended',
  SquadPlayerAdded: 'squad.player_added',
  SquadPlayerUpdated: 'squad.player_updated',
  RoomStatusChanged: 'room.status_changed',
} as const;

export type RealtimeEventName =
  (typeof RealtimeEvent)[keyof typeof RealtimeEvent];

export const RealtimeClientEvent = {
  SubscribeLobby: 'lobby.subscribe',
  UnsubscribeLobby: 'lobby.unsubscribe',
  SubscribeRoom: 'room.subscribe',
  UnsubscribeRoom: 'room.unsubscribe',
} as const;

export const LOBBY_CHANNEL = 'lobby';

export function roomChannel(roomCode: string): string {
  return `room:${roomCode.trim().toUpperCase()}`;
}
