import { Injectable } from '@nestjs/common';
import type { Server } from 'socket.io';
import {
  LOBBY_CHANNEL,
  RealtimeEventName,
  roomChannel,
} from './realtime.events';

export type RealtimePayload = Record<string, unknown>;

@Injectable()
export class RealtimeService {
  private server: Server | null = null;

  setServer(server: Server): void {
    this.server = server;
  }

  emitToLobby(event: RealtimeEventName, payload: RealtimePayload): void {
    this.server?.to(LOBBY_CHANNEL).emit(event, payload);
  }

  emitToRoom(
    roomCode: string,
    event: RealtimeEventName,
    payload: RealtimePayload,
  ): void {
    this.server?.to(roomChannel(roomCode)).emit(event, payload);
  }
}
