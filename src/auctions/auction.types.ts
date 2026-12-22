import type { RoomAuction } from 'generated/prisma/client';

export interface LockedAuction extends RoomAuction {
  room_code: string;
}

export interface SoldAwardResponse {
  status: 'sold';
  auction_id: string;
  player_id: string;
  winner: string;
  price: number;
  assigned_slot: string | null;
}

export interface UnsoldAwardResponse {
  status: 'unsold';
  auction_id: string;
}

export interface AlreadyEndedAwardResponse {
  status: string;
  auction_id: string;
  already: true;
}

export type AwardResponse =
  SoldAwardResponse | UnsoldAwardResponse | AlreadyEndedAwardResponse;

export interface AwardedSquadPlayer {
  squad_id: string;
  room_id: string;
  room_code: string;
  player_id: string;
  user_id: string;
  price_paid: number;
  assigned_slot: string | null;
}

export interface AwardOutcome {
  response: AwardResponse;
  room_id: string;
  room_code: string;
  sold?: AwardedSquadPlayer;
  room_finished: boolean;
}
