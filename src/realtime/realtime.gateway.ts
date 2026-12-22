import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayInit,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
  WsException,
} from '@nestjs/websockets';
import type { Socket, Server } from 'socket.io';
import { extractBearerToken } from '../auth/bearer-token';
import { TokenService } from '../auth/token.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  LOBBY_CHANNEL,
  RealtimeClientEvent,
  roomChannel,
} from './realtime.events';
import { RealtimeService } from './realtime.service';
import { normalizeRoomCode } from '../rooms/room-code';

interface SocketUserData {
  user_id?: string;
  auth_promise?: Promise<string>;
}

@WebSocketGateway()
export class RealtimeGateway implements OnGatewayInit, OnGatewayConnection {
  @WebSocketServer()
  private server!: Server;

  constructor(
    private readonly tokenService: TokenService,
    private readonly prisma: PrismaService,
    private readonly realtimeService: RealtimeService,
  ) {}

  afterInit(server: Server): void {
    this.realtimeService.setServer(server);
  }

  async handleConnection(client: Socket): Promise<void> {
    const token = this.readTokenFromHandshake(client);
    if (!token) {
      client.disconnect(true);
      return;
    }

    const socketData = client.data as SocketUserData;
    const authPromise = this.tokenService
      .verifyAccessToken(token)
      .then((user) => {
        socketData.user_id = user.userId;
        return user.userId;
      });
    socketData.auth_promise = authPromise;

    try {
      await authPromise;
    } catch {
      client.disconnect(true);
    }
  }

  @SubscribeMessage(RealtimeClientEvent.SubscribeLobby)
  async subscribeLobby(@ConnectedSocket() client: Socket) {
    await this.requireUserId(client);
    await client.join(LOBBY_CHANNEL);
    return { ok: true, channel: LOBBY_CHANNEL };
  }

  @SubscribeMessage(RealtimeClientEvent.UnsubscribeLobby)
  async unsubscribeLobby(@ConnectedSocket() client: Socket) {
    await this.requireUserId(client);
    await client.leave(LOBBY_CHANNEL);
    return { ok: true, channel: LOBBY_CHANNEL };
  }

  @SubscribeMessage(RealtimeClientEvent.SubscribeRoom)
  async subscribeRoom(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: unknown,
  ) {
    const userId = await this.requireUserId(client);
    const code = this.readRoomCode(payload);

    const room = await this.prisma.room.findUnique({
      where: { code },
      select: { id: true },
    });
    if (!room) {
      throw new WsException('Room not found');
    }

    const membership = await this.prisma.roomPlayer.findUnique({
      where: {
        room_id_user_id: { room_id: room.id, user_id: userId },
      },
      select: { user_id: true },
    });
    if (!membership) {
      throw new WsException('You are not in this room');
    }

    const channel = roomChannel(code);
    await client.join(channel);
    return { ok: true, channel };
  }

  @SubscribeMessage(RealtimeClientEvent.UnsubscribeRoom)
  async unsubscribeRoom(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: unknown,
  ) {
    await this.requireUserId(client);
    const code = this.readRoomCode(payload);
    const channel = roomChannel(code);
    await client.leave(channel);
    return { ok: true, channel };
  }

  private async requireUserId(client: Socket): Promise<string> {
    const socketData = client.data as SocketUserData;
    if (socketData.user_id) {
      return socketData.user_id;
    }
    if (socketData.auth_promise) {
      try {
        return await socketData.auth_promise;
      } catch {
        throw new WsException('Not authenticated');
      }
    }
    throw new WsException('Not authenticated');
  }

  private readRoomCode(payload: unknown): string {
    if (
      typeof payload !== 'object' ||
      payload === null ||
      !('code' in payload)
    ) {
      throw new WsException('Room code is required');
    }

    const rawCode = (payload as { code?: unknown }).code;
    if (typeof rawCode !== 'string') {
      throw new WsException('Room code is required');
    }

    const code = normalizeRoomCode(rawCode);
    if (code.length !== 5) {
      throw new WsException('Room code is required');
    }
    return code;
  }

  private readTokenFromHandshake(client: Socket): string | null {
    const headerToken = extractBearerToken(
      client.handshake.headers.authorization,
    );
    if (headerToken) {
      return headerToken;
    }

    const auth = client.handshake.auth as Record<string, unknown>;
    const authToken = auth.token;
    if (typeof authToken !== 'string') {
      return null;
    }

    const trimmedToken = authToken.trim();
    if (!trimmedToken) {
      return null;
    }

    return extractBearerToken(trimmedToken) ?? trimmedToken;
  }
}
