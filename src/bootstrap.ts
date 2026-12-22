import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { isOriginAllowed, parseAllowedOrigins } from './common/cors';
import { SocketIoAdapter } from './realtime/socket-io.adapter';
import { setupSwagger } from './swagger/swagger';

export async function createApp(): Promise<NestExpressApplication> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    bodyParser: false,
  });
  configureApp(app);
  return app;
}

export function configureApp(app: NestExpressApplication): void {
  const config = app.get(ConfigService);
  const nodeEnv = config.get<string>('NODE_ENV')?.trim().toLowerCase();
  const isProduction = nodeEnv === 'production';
  const allowedOrigins = parseAllowedOrigins(
    config.get<string>('CORS_ORIGIN'),
    config.get<string>('FRONTEND_URL'),
  );

  const trustProxy = parseTrustProxy(config.get<string>('TRUST_PROXY'));
  if (trustProxy !== undefined) {
    app.set('trust proxy', trustProxy);
  }

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'", "'unsafe-inline'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          imgSrc: ["'self'", 'data:'],
          fontSrc: ["'self'", 'data:'],
          connectSrc: ["'self'"],
          objectSrc: ["'none'"],
          frameAncestors: ["'none'"],
          baseUri: ["'self'"],
          formAction: ["'self'"],
          upgradeInsecureRequests: isProduction ? [] : null,
        },
      },
      crossOriginEmbedderPolicy: false,
      strictTransportSecurity: isProduction ? undefined : false,
    }),
  );

  app.enableCors({
    origin: (origin, callback) =>
      callback(null, isOriginAllowed(origin, allowedOrigins)),
    credentials: true,
    methods: ['GET', 'POST', 'PATCH', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    maxAge: 86_400,
  });

  const bodyLimit = config.get<string>('BODY_LIMIT')?.trim() || '100kb';
  app.useBodyParser('json', { limit: bodyLimit });
  app.useBodyParser('urlencoded', { limit: bodyLimit, extended: false });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  app.useWebSocketAdapter(new SocketIoAdapter(app, allowedOrigins));
  app.enableShutdownHooks();

  const swaggerEnabled =
    config.get<string>('SWAGGER_ENABLED')?.trim().toLowerCase() !== 'false';
  if (swaggerEnabled) {
    setupSwagger(app, config.get<string>('SWAGGER_PATH'));
  }
}

function parseTrustProxy(
  rawValue: string | undefined,
): boolean | number | string | undefined {
  const value = rawValue?.trim();
  if (!value) {
    return undefined;
  }
  if (value === 'true') {
    return 1;
  }
  if (value === 'false') {
    return false;
  }
  if (/^\d+$/.test(value)) {
    return Number(value);
  }
  return value;
}
