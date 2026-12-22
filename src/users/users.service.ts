import {
  Injectable,
  NotFoundException,
  UnauthorizedException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { PublicUser, toPublicUser } from '../common/presenters/user.presenter';
import { UpdateProfileDto } from './dto/update-profile.dto';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async getMe(userId: string): Promise<PublicUser> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { profile: true },
    });

    if (!user) {
      throw new UnauthorizedException('Not authenticated');
    }

    return toPublicUser(user);
  }

  async updateMe(userId: string, dto: UpdateProfileDto): Promise<PublicUser> {
    const updates: { username?: string; avatar_url?: string | null } = {};

    if (dto.username !== undefined && dto.username !== null) {
      const username = dto.username.trim();
      if (!username) {
        throw new UnprocessableEntityException('Username cannot be empty');
      }
      updates.username = username;
    }

    if (dto.avatar_url !== undefined) {
      const avatarUrl = dto.avatar_url?.trim();
      updates.avatar_url = avatarUrl ? avatarUrl : null;
    }

    if (Object.keys(updates).length > 0) {
      const result = await this.prisma.profile.updateMany({
        where: { id: userId },
        data: updates,
      });
      if (result.count === 0) {
        throw new NotFoundException('Profile not found');
      }
    }

    return this.getMe(userId);
  }
}
