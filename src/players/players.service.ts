import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class PlayersService {
  constructor(private readonly prisma: PrismaService) {}

  list(position?: string) {
    return this.prisma.player.findMany({
      where: position ? { positions: { has: position } } : undefined,
      orderBy: [{ display_name: 'asc' }, { id: 'asc' }],
      select: {
        id: true,
        slug: true,
        full_name: true,
        display_name: true,
        club: true,
        positions: true,
        starting_price: true,
        created_at: true,
      },
    });
  }
}
