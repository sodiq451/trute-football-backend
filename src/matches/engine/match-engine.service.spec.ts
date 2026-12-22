import {
  MatchEngineInput,
  MatchEnginePlayer,
  MatchEngineTeam,
} from './match-engine.types';
import { MatchEngineService } from './match-engine.service';
import { scorerWeightForPositions } from './match-weights';

function createPlayer(
  userId: string,
  playerId: string,
  name: string,
  positions: string[],
  rating: number,
): MatchEnginePlayer {
  return {
    user_id: userId,
    player_id: playerId,
    display_name: name,
    positions,
    rating,
  };
}

function createTeam(
  userId: string,
  username: string,
  ratings: number[],
): MatchEngineTeam {
  const templates: [string, string[]][] = [
    ['Keeper', ['GK']],
    ['Back', ['CB']],
    ['Mid', ['CM']],
    ['Wing', ['LW']],
    ['Striker', ['CF']],
  ];
  return {
    user_id: userId,
    username,
    players: templates.map(([label, positions], index) =>
      createPlayer(
        userId,
        `${userId}-${index}`,
        `${username} ${label}`,
        positions,
        ratings[index],
      ),
    ),
  };
}

function createInput(roomId: string): MatchEngineInput {
  return {
    room_id: roomId,
    home: createTeam('home-id', 'Home FC', [7, 7.5, 8, 8.5, 9]),
    away: createTeam('away-id', 'Away FC', [5, 5, 6, 6, 7]),
  };
}

describe('MatchEngineService', () => {
  const engine = new MatchEngineService();

  it('produces the same result for the same room and squads', () => {
    const input = createInput('room-deterministic');

    expect(engine.generate(input)).toEqual(engine.generate(input));
  });

  it('keeps scores, scorers, minutes, ratings, and commentary valid', () => {
    const input = createInput('room-valid');
    const result = engine.generate(input);
    const homeNames = new Set(
      input.home.players.map((player) => player.display_name),
    );
    const awayNames = new Set(
      input.away.players.map((player) => player.display_name),
    );

    expect(result.home_score).toBeGreaterThanOrEqual(0);
    expect(result.home_score).toBeLessThanOrEqual(7);
    expect(result.away_score).toBeGreaterThanOrEqual(0);
    expect(result.away_score).toBeLessThanOrEqual(7);
    expect(result.home_scorers).toHaveLength(result.home_score);
    expect(result.away_scorers).toHaveLength(result.away_score);
    expect(result.home_rating).toBe(8);
    expect(result.away_rating).toBe(5.8);

    for (const scorer of result.home_scorers) {
      expect(homeNames.has(scorer.name)).toBe(true);
      expect(scorer.minute).toBeGreaterThanOrEqual(1);
      expect(scorer.minute).toBeLessThanOrEqual(94);
    }
    for (const scorer of result.away_scorers) {
      expect(awayNames.has(scorer.name)).toBe(true);
      expect(scorer.minute).toBeGreaterThanOrEqual(1);
      expect(scorer.minute).toBeLessThanOrEqual(94);
    }
    expect(result.commentary).toContain(input.home.username);
    expect(result.commentary).toContain(input.away.username);
  });

  it('gives goalkeepers no scoring weight', () => {
    expect(scorerWeightForPositions(['GK'])).toBe(0);
    expect(scorerWeightForPositions(['CF'])).toBeGreaterThan(0);
  });
});
