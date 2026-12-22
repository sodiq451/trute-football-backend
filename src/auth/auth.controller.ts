import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Response } from 'express';
import {
  ApiBadRequestError,
  ApiConflictError,
  ApiInternalError,
  ApiServiceUnavailableError,
  ApiTooManyRequestsError,
  ApiUnauthorizedError,
} from '../swagger/api-responses';
import { AuthService } from './auth.service';
import { CurrentUser } from './current-user.decorator';
import { AuthResponseDto, LogoutResponseDto } from './dto/auth-response.dto';
import { LoginDto } from './dto/login.dto';
import { LogoutDto } from './dto/logout.dto';
import { RefreshTokenDto } from './dto/refresh-token.dto';
import { SignupDto } from './dto/signup.dto';
import { GoogleOauthService } from './google-oauth.service';
import { JwtAuthGuard } from './jwt-auth.guard';
import type { AuthenticatedUser } from './auth.types';

const CREDENTIALS_THROTTLE = {
  default: { limit: 10, ttl: 60_000 },
};
const SESSION_THROTTLE = {
  default: { limit: 30, ttl: 60_000 },
};
const GOOGLE_AUTH_THROTTLE = {
  default: { limit: 20, ttl: 60_000 },
};

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly googleOauthService: GoogleOauthService,
  ) {}

  @Post('signup')
  @Throttle(CREDENTIALS_THROTTLE)
  @ApiOperation({
    summary: 'Sign up with email and password',
    description:
      'Creates a user and profile, returning an access token and a rotating refresh token.',
  })
  @ApiCreatedResponse({
    description: 'Account created and session issued.',
    type: AuthResponseDto,
  })
  @ApiBadRequestError()
  @ApiConflictError('An account with this email already exists.')
  @ApiTooManyRequestsError()
  @ApiInternalError()
  signup(@Body() dto: SignupDto) {
    return this.authService.signup(dto);
  }

  @HttpCode(HttpStatus.OK)
  @Post('login')
  @Throttle(CREDENTIALS_THROTTLE)
  @ApiOperation({
    summary: 'Log in with email and password',
    description: 'Returns a new access token and rotating refresh token.',
  })
  @ApiOkResponse({
    description: 'Authenticated.',
    type: AuthResponseDto,
  })
  @ApiBadRequestError()
  @ApiUnauthorizedError('Invalid email or password.')
  @ApiTooManyRequestsError()
  @ApiInternalError()
  login(@Body() dto: LoginDto) {
    return this.authService.login(dto);
  }

  @HttpCode(HttpStatus.OK)
  @Post('refresh')
  @Throttle(SESSION_THROTTLE)
  @ApiOperation({
    summary: 'Refresh tokens',
    description:
      'Validates the stored refresh token, revokes it, and issues a new token pair.',
  })
  @ApiOkResponse({
    description: 'Token pair rotated.',
    type: AuthResponseDto,
  })
  @ApiBadRequestError()
  @ApiUnauthorizedError('Invalid, expired, revoked, or reused refresh token.')
  @ApiTooManyRequestsError()
  @ApiInternalError()
  refresh(@Body() dto: RefreshTokenDto) {
    return this.authService.refresh(dto.refresh_token);
  }

  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  @Post('logout')
  @Throttle(SESSION_THROTTLE)
  @ApiBearerAuth('access-token')
  @ApiOperation({
    summary: 'Log out',
    description:
      'Revokes the supplied refresh token, or every active refresh token for the authenticated user when omitted.',
  })
  @ApiOkResponse({
    description: 'Session revoked.',
    type: LogoutResponseDto,
  })
  @ApiBadRequestError()
  @ApiUnauthorizedError()
  @ApiTooManyRequestsError()
  @ApiInternalError()
  async logout(@CurrentUser() user: AuthenticatedUser, @Body() dto: LogoutDto) {
    await this.authService.logout(user.userId, dto.refresh_token);
    return { success: true };
  }

  @Get('google')
  @Throttle(GOOGLE_AUTH_THROTTLE)
  @ApiOperation({
    summary: 'Start Google OAuth',
    description:
      'Redirects the browser to Google consent. Requires GOOGLE_CLIENT_ID and GOOGLE_REDIRECT_URI.',
  })
  @ApiFoundResponse({
    description: '302 redirect to the Google authorization URL.',
  })
  @ApiServiceUnavailableError('Google sign-in is not configured.')
  @ApiTooManyRequestsError()
  @ApiInternalError()
  async google(@Res() response: Response): Promise<void> {
    const authorizationUrl =
      await this.googleOauthService.getAuthorizationUrl();
    response.redirect(authorizationUrl);
  }

  @Get('google/callback')
  @Throttle(GOOGLE_AUTH_THROTTLE)
  @ApiOperation({
    summary: 'Handle Google OAuth callback',
    description:
      'Verifies OAuth state, exchanges the Google code, creates or links the user, and redirects to the frontend.',
  })
  @ApiQuery({
    name: 'code',
    required: false,
    type: String,
    description: 'Authorization code issued by Google.',
  })
  @ApiQuery({
    name: 'state',
    required: false,
    type: String,
    description: 'Signed OAuth state created by GET /auth/google.',
  })
  @ApiQuery({
    name: 'error',
    required: false,
    type: String,
    description: 'Error value supplied by Google when consent fails.',
  })
  @ApiFoundResponse({
    description:
      '302 redirect to FRONTEND_URL/start with access_token, refresh_token, token_type, and expires_in query parameters on success, or to FRONTEND_URL/?error=google_auth_failed on failure.',
  })
  @ApiTooManyRequestsError()
  @ApiInternalError()
  async googleCallback(
    @Query('code') code: string | undefined,
    @Query('state') state: string | undefined,
    @Query('error') error: string | undefined,
    @Res() response: Response,
  ): Promise<void> {
    if (error || !code || !state) {
      response.redirect(this.googleOauthService.buildFrontendErrorRedirect());
      return;
    }

    try {
      const tokenPair = await this.googleOauthService.completeCallback(
        code,
        state,
      );
      response.redirect(
        this.googleOauthService.buildFrontendSuccessRedirect(tokenPair),
      );
    } catch {
      response.redirect(this.googleOauthService.buildFrontendErrorRedirect());
    }
  }
}
