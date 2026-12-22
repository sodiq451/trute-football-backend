import { ApiProperty } from '@nestjs/swagger';

export class GoalScorerResponseDto {
  @ApiProperty({ example: 'Lionel Messi' })
  name!: string;

  @ApiProperty({ example: 34, description: 'Goal minute (1-90).' })
  minute!: number;
}

export class MatchResultResponseDto {
  @ApiProperty({ format: 'uuid' })
  room_id!: string;

  @ApiProperty({ format: 'uuid' })
  home_user_id!: string;

  @ApiProperty({ format: 'uuid' })
  away_user_id!: string;

  @ApiProperty({ example: 'Pro Manager' })
  home_name!: string;

  @ApiProperty({ example: 'Rival Manager' })
  away_name!: string;

  @ApiProperty({ example: 2 })
  home_score!: number;

  @ApiProperty({ example: 1 })
  away_score!: number;

  @ApiProperty({ type: [GoalScorerResponseDto] })
  home_scorers!: GoalScorerResponseDto[];

  @ApiProperty({ type: [GoalScorerResponseDto] })
  away_scorers!: GoalScorerResponseDto[];

  @ApiProperty({
    type: Number,
    nullable: true,
    example: 7.4,
    description: 'Team rating rounded to one decimal place.',
  })
  home_rating!: number | null;

  @ApiProperty({
    type: Number,
    nullable: true,
    example: 6.8,
    description: 'Team rating rounded to one decimal place.',
  })
  away_rating!: number | null;

  @ApiProperty({
    example: '2-1: A tight contest settled by a late winner.',
    description: 'Deterministic match summary.',
  })
  commentary!: string;

  @ApiProperty({ format: 'date-time' })
  created_at!: string;
}

export class RematchResponseDto {
  @ApiProperty({
    enum: ['waiting', 'playing', 'finished'],
    example: 'waiting',
    description:
      'Current room status. A finished room is reset to waiting; calling this endpoint on a room that is not finished leaves its status unchanged.',
  })
  status!: string;
}
