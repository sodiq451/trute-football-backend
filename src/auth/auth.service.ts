import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { compare, hash } from 'bcryptjs';
import { PrismaService } from '../prisma/prisma.service';
import { resolveUsername } from '../common/utils/resolve-username';
import { isUniqueConstraintError } from '../common/utils/prisma-errors';
import { AuthResponse, toAuthResponse } from './auth.presenter';
import { LoginDto } from './dto/login.dto';
import { SignupDto } from './dto/signup.dto';
import { TokenPair } from './token.types';
import { TokenService } from './token.service';
import { UserWithProfile } from '../common/presenters/user.presenter';

const PASSWORD_SALT_ROUNDS = 10;

export interface GoogleIdentity {
  google_id: string;
  email: string;
  name?: string | null;
  avatar_url?: string | null;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tokens: TokenService,
  ) {}

  async signup(dto: SignupDto): Promise<AuthResponse> {
    const email = normalizeEmail(dto.email);
    const username = resolveUsername(email, [dto.username]);

    const existingUser = await this.prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });
    if (existingUser) {
      throw new ConflictException('An account with this email already exists');
    }

    const passwordHash = await hash(dto.password, PASSWORD_SALT_ROUNDS);

    try {
      const { tokenPair, user } = await this.prisma.$transaction(async (tx) => {
        const createdUser = await tx.user.create({
          data: { email, password_hash: passwordHash },
        });

        await tx.profile.create({
          data: { id: createdUser.id, username },
        });

        const userWithProfile = await tx.user.findUniqueOrThrow({
          where: { id: createdUser.id },
          include: { profile: true },
        });
        const tokens = await this.tokens.issueTokens(createdUser, tx);

        return { tokenPair: tokens, user: userWithProfile };
      });

      return toAuthResponse(tokenPair, user);
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        throw new ConflictException(
          'An account with this email already exists',
        );
      }
      throw error;
    }
  }

  async login(dto: LoginDto): Promise<AuthResponse> {
    const email = normalizeEmail(dto.email);
    const user = await this.prisma.user.findUnique({
      where: { email },
      include: { profile: true },
    });

    if (!user?.password_hash) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const passwordMatches = await compare(dto.password, user.password_hash);
    if (!passwordMatches) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const tokenPair = await this.tokens.issueTokens(user);
    return toAuthResponse(tokenPair, user);
  }

  async refresh(refreshToken: string): Promise<AuthResponse> {
    const payload = await this.tokens.verifyRefreshToken(refreshToken);
    const tokenHash = this.tokens.hashToken(refreshToken);

    const { tokenPair, user } = await this.prisma.$transaction(async (tx) => {
      const storedToken = await tx.refreshToken.findUnique({
        where: { id: payload.jti },
      });

      if (
        !storedToken ||
        storedToken.user_id !== payload.sub ||
        storedToken.token_hash !== tokenHash ||
        storedToken.revoked_at !== null ||
        storedToken.expires_at.getTime() <= Date.now()
      ) {
        throw new UnauthorizedException('Invalid refresh token');
      }

      const userWithProfile = await tx.user.findUnique({
        where: { id: payload.sub },
        include: { profile: true },
      });
      if (!userWithProfile) {
        throw new UnauthorizedException('Invalid refresh token');
      }

      const revoked = await tx.refreshToken.updateMany({
        where: { id: storedToken.id, revoked_at: null },
        data: { revoked_at: new Date() },
      });
      if (revoked.count !== 1) {
        throw new UnauthorizedException('Invalid refresh token');
      }

      const newTokens = await this.tokens.issueTokens(userWithProfile, tx);
      return { tokenPair: newTokens, user: userWithProfile };
    });

    return toAuthResponse(tokenPair, user);
  }

  async logout(userId: string, refreshToken?: string): Promise<void> {
    if (refreshToken) {
      await this.tokens.revokeTokenByHash(
        userId,
        this.tokens.hashToken(refreshToken),
      );
      return;
    }

    await this.tokens.revokeAllTokens(userId);
  }

  async signInWithGoogle(
    identity: GoogleIdentity,
  ): Promise<{ user: UserWithProfile; tokenPair: TokenPair }> {
    const email = normalizeEmail(identity.email);
    const fallbackUsername = resolveUsername(email, [identity.name]);

    return this.prisma.$transaction(async (tx) => {
      let user = await tx.user.findUnique({
        where: { google_id: identity.google_id },
        include: { profile: true },
      });

      if (!user) {
        const existingByEmail = await tx.user.findUnique({
          where: { email },
          include: { profile: true },
        });

        if (existingByEmail) {
          if (
            existingByEmail.google_id &&
            existingByEmail.google_id !== identity.google_id
          ) {
            throw new ConflictException(
              'This email is linked to another Google account',
            );
          }

          user = await tx.user.update({
            where: { id: existingByEmail.id },
            data: { google_id: identity.google_id },
            include: { profile: true },
          });
        } else {
          const createdUser = await tx.user.create({
            data: { email, google_id: identity.google_id },
          });
          await tx.profile.create({
            data: {
              id: createdUser.id,
              username: fallbackUsername,
              avatar_url: identity.avatar_url ?? null,
            },
          });
          user = await tx.user.findUniqueOrThrow({
            where: { id: createdUser.id },
            include: { profile: true },
          });
        }
      }

      if (!user.profile) {
        await tx.profile.create({
          data: {
            id: user.id,
            username: fallbackUsername,
            avatar_url: identity.avatar_url ?? null,
          },
        });
        user = await tx.user.findUniqueOrThrow({
          where: { id: user.id },
          include: { profile: true },
        });
      }

      const tokenPair = await this.tokens.issueTokens(user, tx);
      return { user, tokenPair };
    });
  }
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}
