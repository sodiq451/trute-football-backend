import { ApiProperty } from '@nestjs/swagger';
import { IsInt, Min } from 'class-validator';

export class PlaceBidDto {
  @ApiProperty({
    example: 5,
    minimum: 1,
    description:
      'Bid amount. Must be at least current_bid + 1 and within remaining budget.',
  })
  @IsInt()
  @Min(1)
  amount!: number;
}
