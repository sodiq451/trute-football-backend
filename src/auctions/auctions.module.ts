import { Module } from '@nestjs/common';
import { RoomsModule } from '../rooms/rooms.module';
import { AuctionAwardService } from './auction-award.service';
import { AuctionsController } from './auctions.controller';
import { AuctionsService } from './auctions.service';

@Module({
  imports: [RoomsModule],
  controllers: [AuctionsController],
  providers: [AuctionsService, AuctionAwardService],
})
export class AuctionsModule {}
