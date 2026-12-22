import { ApiProperty } from '@nestjs/swagger';

export class MyStatsResponseDto {
  @ApiProperty({ example: 4 })
  played!: number;

  @ApiProperty({ example: 3 })
  wins!: number;

  @ApiProperty({
    example: 1,
    description: 'Leaderboard rank; 0 when the user has no completed games.',
  })
  rank!: number;
}

export class LeaderboardEntryResponseDto {
  @ApiProperty({ example: 1 })
  rank!: number;

  @ApiProperty({ format: 'uuid' })
  user_id!: string;

  @ApiProperty({ example: 'Pro Manager' })
  username!: string;

  @ApiProperty({ example: 4 })
  played!: number;

  @ApiProperty({ example: 3 })
  wins!: number;
}
