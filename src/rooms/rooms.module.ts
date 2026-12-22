import { Module } from '@nestjs/common';
import { RoomAccessService } from './room-access.service';
import { RoomStateService } from './room-state.service';
import { RoomsController } from './rooms.controller';
import { RoomsService } from './rooms.service';

@Module({
  controllers: [RoomsController],
  providers: [RoomsService, RoomStateService, RoomAccessService],
  exports: [RoomAccessService],
})
export class RoomsModule {}
