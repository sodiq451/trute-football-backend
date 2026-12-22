import {
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AuthService } from './auth.service';
import { TokenPair } from './token.types';
import { TokenService } from './token.service';

interface GoogleTokenResponse {
  access_token?: string;
}

interface GoogleUserInfoResponse {
  sub?: string;
  email?: string;
  email_verified?: boolean;
  name?: string;
  picture?: string;
}

@Injectable()
export class GoogleOauthService {
  constructor(
    private readonly configService: ConfigService,
    private readonly tokens: TokenService,
    private readonly authService: AuthService,
  ) {}

  async getAuthorizationUrl(): Promise<string> {
    const clientId = this.requireConfig('GOOGLE_CLIENT_ID');
    const redirectUri = this.requireConfig('GOOGLE_REDIRECT_URI');
    const state = await this.tokens.createOAuthState();

    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      response_type: 'code',
      scope: 'openid email profile',
      state,
      prompt: 'select_account',
    });

    return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
  }

  async completeCallback(code: string, state: string): Promise<TokenPair> {
    await this.tokens.verifyOAuthState(state);

    const clientId = this.requireConfig('GOOGLE_CLIENT_ID');
    const clientSecret = this.requireConfig('GOOGLE_CLIENT_SECRET');
    const redirectUri = this.requireConfig('GOOGLE_REDIRECT_URI');

    const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: 'authorization_code',
      }),
    });

    const tokenBody = (await this.readJson(
      tokenResponse,
    )) as GoogleTokenResponse;
    if (!tokenResponse.ok || !tokenBody.access_token) {
      throw new UnauthorizedException('Google authentication failed');
    }

    const userInfoResponse = await fetch(
      'https://www.googleapis.com/oauth2/v3/userinfo',
      {
        headers: {
          Authorization: `Bearer ${tokenBody.access_token}`,
        },
      },
    );

    const userInfo = (await this.readJson(
      userInfoResponse,
    )) as GoogleUserInfoResponse;
    if (
      !userInfoResponse.ok ||
      !userInfo.sub ||
      !userInfo.email ||
      userInfo.email_verified === false
    ) {
      throw new UnauthorizedException('Google authentication failed');
    }

    const { tokenPair } = await this.authService.signInWithGoogle({
      google_id: userInfo.sub,
      email: userInfo.email,
      name: userInfo.name ?? null,
      avatar_url: userInfo.picture ?? null,
    });

    return tokenPair;
  }

  buildFrontendSuccessRedirect(tokenPair: TokenPair): string {
    const url = new URL('/start', this.frontendUrl());
    url.searchParams.set('access_token', tokenPair.access_token);
    url.searchParams.set('refresh_token', tokenPair.refresh_token);
    url.searchParams.set('token_type', tokenPair.token_type);
    url.searchParams.set('expires_in', String(tokenPair.expires_in));
    return url.toString();
  }

  buildFrontendErrorRedirect(): string {
    const url = new URL('/', this.frontendUrl());
    url.searchParams.set('error', 'google_auth_failed');
    return url.toString();
  }

  private frontendUrl(): string {
    return (
      this.configService.get<string>('FRONTEND_URL')?.trim() ||
      'http://localhost:5173'
    );
  }

  private requireConfig(key: string): string {
    const value = this.configService.get<string>(key)?.trim();
    if (!value) {
      throw new ServiceUnavailableException('Google sign-in is not configured');
    }
    return value;
  }

  private async readJson(response: Response): Promise<unknown> {
    try {
      return (await response.json()) as unknown;
    } catch {
      throw new UnauthorizedException('Google authentication failed');
    }
  }
}
