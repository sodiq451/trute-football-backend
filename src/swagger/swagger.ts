import { INestApplication } from '@nestjs/common';
import { DocumentBuilder, OpenAPIObject, SwaggerModule } from '@nestjs/swagger';

function normalizeSwaggerPath(path: string | undefined): string {
  return (path ?? '').replace(/^\/+|\/+$/g, '') || 'docs';
}

function buildDescription(documentPath: string): string {
  return `
## Overview
REST and Socket.IO backend for a two-player football draft game. Players bid on a shared pool of 112 footballers, build an 11-player squad, assign formation slots, and play a deterministic simulated match.

OpenAPI user interface: \`/${documentPath}\`  
OpenAPI JSON: \`/${documentPath}/json\`  
OpenAPI YAML: \`/${documentPath}/yaml\`

## Authentication
1. Call \`POST /auth/signup\` or \`POST /auth/login\` to obtain \`access_token\` and \`refresh_token\`.
2. In Swagger UI click **Authorize** and paste only the \`access_token\` value (the UI adds the \`Bearer \` prefix). For HTTP clients send \`Authorization: Bearer <access_token>\`.
3. Access tokens expire after \`expires_in\` seconds. Call \`POST /auth/refresh\` with \`{ "refresh_token": "..." }\` to rotate both tokens; the previous refresh token is revoked.
4. \`POST /auth/logout\` revokes the supplied refresh token or all refresh tokens for the user when the body is empty.
5. Google OAuth starts at \`GET /auth/google\` and redirects to \`FRONTEND_URL/start\` with tokens, or \`FRONTEND_URL/?error=google_auth_failed\` on failure.

## Rate limiting
Rate limits are applied per client IP. Requests within the quota include \`X-RateLimit-Limit\`, \`X-RateLimit-Remaining\`, and \`X-RateLimit-Reset\` headers. Exceeding the quota returns HTTP \`429\` with a \`Retry-After\` header.
- Global default: 120 requests per 60 seconds (configurable with \`THROTTLE_LIMIT\` and \`THROTTLE_TTL_MS\`).
- \`POST /auth/signup\` and \`POST /auth/login\`: 10 requests per 60 seconds.
- \`POST /auth/refresh\` and \`POST /auth/logout\`: 30 requests per 60 seconds.
- \`GET /auth/google\` and \`GET /auth/google/callback\`: 20 requests per 60 seconds.

When running behind a reverse proxy, configure \`TRUST_PROXY\` so the correct client IP is rate limited. Request bodies are limited to 100 KB by default (\`BODY_LIMIT\`). Unknown JSON fields are rejected with HTTP \`400\`.

## API conventions
- Field names use \`snake_case\`; identifiers are UUIDs; timestamps are ISO-8601 date-time strings.
- Money and prices are integer credits. Each manager starts with a budget of 50; opening bid is 1; minimum increment is 1; each turn lasts 15 seconds; squads hold 11 players; rooms hold 2 managers.
- Error bodies have the shape \`{ "statusCode": number, "message": string | string[], "error": string }\`.
- Player rating values are internal and are never exposed by API responses.
- Match results are deterministic per room and idempotently generated; rematch archives the completed result into history before resetting the room.

## Realtime protocol (Socket.IO)
Connect to the same host as the HTTP API using Socket.IO with path \`/socket.io\` (default transports). Authenticate during the handshake with \`auth: { token: "<access_token>" }\` or an \`Authorization: Bearer <access_token>\` header. Invalid or missing tokens are disconnected. Browser origins must be listed in \`CORS_ORIGIN\` (or \`FRONTEND_URL\`).

### Client events (acknowledged)
- \`lobby.subscribe\` with no payload (or \`{}\`): joins \`lobby\`; ack \`{ "ok": true, "channel": "lobby" }\`.
- \`lobby.unsubscribe\` with no payload: leaves \`lobby\`; same ack.
- \`room.subscribe\` with \`{ "code": "AB12C" }\`: joins \`room:AB12C\`; requires membership; ack \`{ "ok": true, "channel": "room:AB12C" }\`.
- \`room.unsubscribe\` with \`{ "code": "AB12C" }\`: leaves \`room:AB12C\`; same ack.
- Subscription errors include \`Not authenticated\`, \`Room not found\`, \`You are not in this room\`, or \`Room code is required\`.

### Server events
- \`room.created\` (lobby): \`{ "room": RoomSummary }\`.
- \`room.updated\` (lobby): \`{ "room": RoomSummary }\` after join/leave/rematch, or \`{ "room_id", "room_code", "status" }\` when status changes.
- \`room.removed\` (lobby and room): \`{ "room_id", "room_code" }\`.
- \`membership.joined\` (room): \`{ "room_id", "room_code", "user_id" }\`.
- \`membership.left\` (room): \`{ "room_id", "room_code", "user_id" }\`.
- \`auction.started\` (room): \`{ "room_id", "room_code", "auction_id", "player_id", "current_bid", "turn_user_id", "ends_at" }\`.
- \`auction.updated\` (room): \`{ "room_id", "room_code", "auction_id", "current_bid", "current_bidder", "current_bidder_name", "turn_user_id", "ends_at" }\`.
- \`auction.ended\` (room): \`{ "room_id", "room_code", "auction_id", "status", "player_id?", "winner?", "price?", "assigned_slot?" }\`.
- \`squad.player_added\` (room): \`{ "room_id", "room_code", "squad_id", "player_id", "user_id", "price_paid", "assigned_slot", "auction_id" }\`.
- \`squad.player_updated\` (room): \`{ "room_id", "room_code", "squad_id", "player_id", "user_id", "assigned_slot" }\`.
- \`room.status_changed\` (room): \`{ "room_id", "room_code", "status" }\`.
`;
}

export function setupSwagger(
  app: INestApplication,
  path?: string,
): OpenAPIObject {
  const documentPath = normalizeSwaggerPath(path);
  const config = new DocumentBuilder()
    .setTitle('Trute Football API')
    .setDescription(buildDescription(documentPath))
    .setVersion('1.0.0')
    .addBearerAuth(
      {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description: 'Paste the access_token value returned by auth endpoints.',
      },
      'access-token',
    )
    .addTag('System', 'Service liveness.')
    .addTag(
      'Auth',
      'Email/password accounts, rotating refresh tokens, and Google OAuth.',
    )
    .addTag('Users', 'Current user and profile management.')
    .addTag('Players', 'Shared player catalog.')
    .addTag('Rooms', 'Lobby, room membership, and live room state.')
    .addTag('Auctions', 'Draft auctions, bidding, passing, and finalization.')
    .addTag('Squads', 'Squad slot assignment.')
    .addTag('Matches', 'Match results and rematches.')
    .addTag('Stats', 'Personal statistics and leaderboard.')
    .addTag(
      'Realtime',
      'Socket.IO channels and events; see the realtime protocol section in the overview.',
    )
    .build();

  const document = SwaggerModule.createDocument(app, config, {
    operationIdFactory: (controllerKey, methodKey) =>
      `${controllerKey}_${methodKey}`,
  });

  SwaggerModule.setup(documentPath, app, document, {
    customSiteTitle: 'Trute Football API Docs',
    jsonDocumentUrl: `${documentPath}/json`,
    yamlDocumentUrl: `${documentPath}/yaml`,
    swaggerOptions: {
      persistAuthorization: true,
      displayRequestDuration: true,
      docExpansion: 'list',
      filter: true,
      tagsSorter: 'alpha',
      operationsSorter: 'alpha',
    },
  });

  return document;
}
