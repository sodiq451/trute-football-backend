import { Body, Controller, Get, Patch, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import {
  ApiBadRequestError,
  ApiInternalError,
  ApiNotFoundError,
  ApiTooManyRequestsError,
  ApiUnauthorizedError,
  ApiUnprocessableError,
} from '../swagger/api-responses';
import { CurrentUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import type { AuthenticatedUser } from '../auth/auth.types';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { PublicUserResponseDto } from './dto/user-response.dto';
import { UsersService } from './users.service';

@ApiTags('Users')
@ApiBearerAuth('access-token')
@Controller('me')
@UseGuards(JwtAuthGuard)
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  @ApiOperation({
    summary: 'Get current user',
    description: 'Returns the authenticated account and its profile.',
  })
  @ApiOkResponse({ type: PublicUserResponseDto })
  @ApiUnauthorizedError()
  @ApiTooManyRequestsError()
  @ApiInternalError()
  getMe(@CurrentUser() user: AuthenticatedUser) {
    return this.usersService.getMe(user.userId);
  }

  @Patch()
  @ApiOperation({
    summary: 'Update current profile',
    description:
      'Updates the username and/or avatar URL of the authenticated user. Omitted fields remain unchanged.',
  })
  @ApiOkResponse({ type: PublicUserResponseDto })
  @ApiBadRequestError()
  @ApiUnauthorizedError()
  @ApiNotFoundError('Profile not found.')
  @ApiUnprocessableError('Username cannot be empty.')
  @ApiTooManyRequestsError()
  @ApiInternalError()
  updateMe(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateProfileDto,
  ) {
    return this.usersService.updateMe(user.userId, dto);
  }
}
