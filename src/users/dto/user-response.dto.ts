import { ApiProperty } from '@nestjs/swagger';

export class PublicProfileResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'Pro Manager' })
  username!: string;

  @ApiProperty({
    type: String,
    nullable: true,
    example: 'https://example.com/avatar.png',
  })
  avatar_url!: string | null;

  @ApiProperty({ example: 0 })
  games_played!: number;

  @ApiProperty({ example: 0 })
  wins!: number;

  @ApiProperty({ example: 0, description: '0 when the player has no games.' })
  rank!: number;

  @ApiProperty({ format: 'date-time' })
  created_at!: string;

  @ApiProperty({ format: 'date-time' })
  updated_at!: string;
}

export class PublicUserResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'email', example: 'owner@example.com' })
  email!: string;

  @ApiProperty({ format: 'date-time' })
  created_at!: string;

  @ApiProperty({ format: 'date-time' })
  updated_at!: string;

  @ApiProperty({
    type: PublicProfileResponseDto,
    nullable: true,
  })
  profile!: PublicProfileResponseDto | null;
}
