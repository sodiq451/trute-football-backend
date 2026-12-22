import { INestApplicationContext } from '@nestjs/common';
import { IoAdapter } from '@nestjs/platform-socket.io';
import type { ServerOptions } from 'socket.io';
import { isOriginAllowed } from '../common/cors';

type SocketServerOptions = ServerOptions & {
  namespace?: string;
  server?: unknown;
};

export class SocketIoAdapter extends IoAdapter {
  constructor(
    app: INestApplicationContext,
    private readonly allowedOrigins: readonly string[],
  ) {
    super(app);
  }

  override createIOServer(
    port: number | undefined,
    options?: SocketServerOptions,
  ): any {
    const cors = {
      origin: (
        origin: string | undefined,
        callback: (error: Error | null, allow?: boolean) => void,
      ) => {
        callback(null, isOriginAllowed(origin, this.allowedOrigins));
      },
      credentials: true,
    };

    return super.createIOServer(port, {
      ...options,
      cors: { ...options?.cors, ...cors },
    });
  }
}
