import { Module } from '@nestjs/common';
import { RoomsModule } from '../rooms/rooms.module';
import { MatchEngineService } from './engine/match-engine.service';
import { MatchesController } from './matches.controller';
import { MatchesService } from './matches.service';

@Module({
  imports: [RoomsModule],
  controllers: [MatchesController],
  providers: [MatchesService, MatchEngineService],
})
export class MatchesModule {}
