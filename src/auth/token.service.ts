import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { createHash, randomUUID } from 'node:crypto';
import { Prisma } from 'generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { TokenPair } from './token.types';

interface AccessTokenPayload {
  sub: string;
  email: string;
  type: 'access';
}

export interface RefreshTokenPayload {
  sub: string;
  email: string;
  type: 'refresh';
  jti: string;
}

interface OAuthStatePayload {
  type: 'oauth_state';
}

type TokenStorageClient = Pick<Prisma.TransactionClient, 'refreshToken'>;

@Injectable()
export class TokenService {
  private readonly refreshSecret: string;
  private readonly accessTtlSeconds: number;
  private readonly refreshTtlSeconds: number;

  constructor(
    private readonly jwtService: JwtService,
    configService: ConfigService,
    private readonly prisma: PrismaService,
  ) {
    this.refreshSecret = configService.getOrThrow<string>('JWT_REFRESH_SECRET');
    this.accessTtlSeconds = readPositiveSeconds(
      configService,
      'JWT_ACCESS_TTL_SECONDS',
      900,
    );
    this.refreshTtlSeconds = readPositiveSeconds(
      configService,
      'JWT_REFRESH_TTL_SECONDS',
      2_592_000,
    );
  }

  get accessTokenLifetimeSeconds(): number {
    return this.accessTtlSeconds;
  }

  async issueTokens(
    user: { id: string; email: string },
    storage?: TokenStorageClient,
  ): Promise<TokenPair> {
    const accessPayload: AccessTokenPayload = {
      sub: user.id,
      email: user.email,
      type: 'access',
    };
    const accessToken = await this.jwtService.signAsync(accessPayload, {
      expiresIn: this.accessTtlSeconds,
    });

    const refreshId = randomUUID();
    const refreshPayload: RefreshTokenPayload = {
      sub: user.id,
      email: user.email,
      type: 'refresh',
      jti: refreshId,
    };
    const refreshToken = await this.jwtService.signAsync(refreshPayload, {
      secret: this.refreshSecret,
      expiresIn: this.refreshTtlSeconds,
    });

    const db = storage ?? this.prisma;
    await db.refreshToken.create({
      data: {
        id: refreshId,
        user_id: user.id,
        token_hash: this.hashToken(refreshToken),
        expires_at: new Date(Date.now() + this.refreshTtlSeconds * 1000),
      },
    });

    return {
      access_token: accessToken,
      refresh_token: refreshToken,
      token_type: 'Bearer',
      expires_in: this.accessTtlSeconds,
    };
  }

  async verifyAccessToken(token: string) {
    try {
      const payload =
        await this.jwtService.verifyAsync<AccessTokenPayload>(token);
      if (payload.type !== 'access' || !payload.sub || !payload.email) {
        throw new Error('Invalid access token payload');
      }
      return { userId: payload.sub, email: payload.email };
    } catch {
      throw new UnauthorizedException('Not authenticated');
    }
  }

  async verifyRefreshToken(token: string): Promise<RefreshTokenPayload> {
    try {
      const payload = await this.jwtService.verifyAsync<RefreshTokenPayload>(
        token,
        { secret: this.refreshSecret },
      );
      if (
        payload.type !== 'refresh' ||
        !payload.sub ||
        !payload.email ||
        !payload.jti
      ) {
        throw new Error('Invalid refresh token payload');
      }
      return payload;
    } catch {
      throw new UnauthorizedException('Invalid refresh token');
    }
  }

  hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }

  async revokeTokenByHash(userId: string, tokenHash: string): Promise<void> {
    await this.prisma.refreshToken.updateMany({
      where: {
        user_id: userId,
        token_hash: tokenHash,
        revoked_at: null,
      },
      data: { revoked_at: new Date() },
    });
  }

  async revokeAllTokens(userId: string): Promise<void> {
    await this.prisma.refreshToken.updateMany({
      where: { user_id: userId, revoked_at: null },
      data: { revoked_at: new Date() },
    });
  }

  async createOAuthState(): Promise<string> {
    const payload: OAuthStatePayload = { type: 'oauth_state' };
    return this.jwtService.signAsync(payload, { expiresIn: 600 });
  }

  async verifyOAuthState(state: string): Promise<void> {
    try {
      const payload =
        await this.jwtService.verifyAsync<OAuthStatePayload>(state);
      if (payload.type !== 'oauth_state') {
        throw new Error('Invalid OAuth state payload');
      }
    } catch {
      throw new UnauthorizedException('Invalid OAuth state');
    }
  }
}

function readPositiveSeconds(
  configService: ConfigService,
  key: string,
  fallback: number,
): number {
  const raw = configService.get<string | number>(key);
  if (raw === undefined || raw === null || raw === '') {
    return fallback;
  }

  const value = Number(raw);
  if (!Number.isFinite(value) || value <= 0) {
    throw new Error(`${key} must be a positive number of seconds`);
  }
  return value;
}
