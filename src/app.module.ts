import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerModule } from '@nestjs/throttler';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AuctionsModule } from './auctions/auctions.module';
import { AuthModule } from './auth/auth.module';
import { readPositiveInteger } from './common/config/read-positive-integer';
import { AppThrottlerGuard } from './common/guards/app-throttler.guard';
import { MatchesModule } from './matches/matches.module';
import { PlayersModule } from './players/players.module';
import { PrismaModule } from './prisma/prisma.module';
import { RealtimeModule } from './realtime/realtime.module';
import { RoomsModule } from './rooms/rooms.module';
import { SquadsModule } from './squads/squads.module';
import { StatsModule } from './stats/stats.module';
import { UsersModule } from './users/users.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ThrottlerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        throttlers: [
          {
            name: 'default',
            ttl: readPositiveInteger(config, 'THROTTLE_TTL_MS', 60_000),
            limit: readPositiveInteger(config, 'THROTTLE_LIMIT', 120),
          },
        ],
        errorMessage: 'Too many requests. Please try again later.',
      }),
    }),
    PrismaModule,
    AuthModule,
    UsersModule,
    PlayersModule,
    RoomsModule,
    AuctionsModule,
    SquadsModule,
    RealtimeModule,
    MatchesModule,
    StatsModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    {
      provide: APP_GUARD,
      useClass: AppThrottlerGuard,
    },
  ],
})
export class AppModule {}
