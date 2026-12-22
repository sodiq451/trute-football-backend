import { Injectable } from '@nestjs/common';
import {
  clamp,
  deterministicUnit,
  samplePoisson,
  weightedPick,
} from './deterministic-random';
import { buildCommentary } from './match-commentary';
import {
  MatchEngineInput,
  MatchEnginePlayer,
  GeneratedMatchResult,
  GoalScorer,
} from './match-engine.types';
import {
  attackWeightForPositions,
  defenceWeightForPositions,
  scorerWeightForPositions,
} from './match-weights';

const DEFAULT_TEAM_STRENGTH = 5.0;
const MIN_XG = 0.15;
const MAX_XG = 4.5;
const MAX_GOALS = 7;
const MIN_MINUTE = 1;
const MAX_MINUTE = 94;

interface TeamStrength {
  attack: number;
  defence: number;
}

@Injectable()
export class MatchEngineService {
  generate(input: MatchEngineInput): GeneratedMatchResult {
    const homeStrength = calculateTeamStrength(input.home.players);
    const awayStrength = calculateTeamStrength(input.away.players);

    const homeExpectedGoals = clamp(
      1.3 *
        (homeStrength.attack / Math.max(awayStrength.defence, 3.0)) ** 2 *
        1.06,
      MIN_XG,
      MAX_XG,
    );
    const awayExpectedGoals = clamp(
      1.3 * (awayStrength.attack / Math.max(homeStrength.defence, 3.0)) ** 2,
      MIN_XG,
      MAX_XG,
    );

    const homeScore = samplePoisson(
      homeExpectedGoals,
      `${input.room_id}:hgoal`,
      MAX_GOALS,
    );
    const awayScore = samplePoisson(
      awayExpectedGoals,
      `${input.room_id}:agoal`,
      MAX_GOALS,
    );

    const homeScorers = generateScorers(
      input.home.players,
      homeScore,
      `${input.room_id}:home`,
    );
    const awayScorers = generateScorers(
      input.away.players,
      awayScore,
      `${input.room_id}:away`,
    );

    const commentary = buildCommentary({
      room_id: input.room_id,
      home: input.home,
      away: input.away,
      home_score: homeScore,
      away_score: awayScore,
      home_scorers: homeScorers,
      away_scorers: awayScorers,
    });

    return {
      home_score: homeScore,
      away_score: awayScore,
      home_scorers: homeScorers,
      away_scorers: awayScorers,
      home_rating: averageRating(input.home.players),
      away_rating: averageRating(input.away.players),
      commentary,
    };
  }
}

function calculateTeamStrength(
  players: readonly MatchEnginePlayer[],
): TeamStrength {
  let attackTotal = 0;
  let attackWeightTotal = 0;
  let defenceTotal = 0;
  let defenceWeightTotal = 0;

  for (const player of players) {
    const attackWeight = attackWeightForPositions(player.positions);
    const defenceWeight = defenceWeightForPositions(player.positions);

    attackTotal += player.rating * attackWeight;
    attackWeightTotal += attackWeight;
    defenceTotal += player.rating * defenceWeight;
    defenceWeightTotal += defenceWeight;
  }

  return {
    attack:
      attackWeightTotal > 0
        ? attackTotal / attackWeightTotal
        : DEFAULT_TEAM_STRENGTH,
    defence:
      defenceWeightTotal > 0
        ? defenceTotal / defenceWeightTotal
        : DEFAULT_TEAM_STRENGTH,
  };
}

function generateScorers(
  players: readonly MatchEnginePlayer[],
  goalCount: number,
  seedPrefix: string,
): GoalScorer[] {
  if (goalCount <= 0 || players.length === 0) {
    return [];
  }

  const eligiblePlayers = players.filter(
    (player) =>
      scorerWeightForPositions(player.positions) > 0 && player.rating > 0,
  );
  if (eligiblePlayers.length === 0) {
    return [];
  }

  const scorers: GoalScorer[] = [];
  for (let goalIndex = 0; goalIndex < goalCount; goalIndex += 1) {
    const scorerUnit = deterministicUnit(`${seedPrefix}:scorer:${goalIndex}`);
    const scorer = weightedPick(
      eligiblePlayers,
      (player) => scorerWeightForPositions(player.positions) * player.rating,
      scorerUnit,
    );
    if (!scorer) {
      continue;
    }

    const minuteUnit = deterministicUnit(`${seedPrefix}:minute:${goalIndex}`);
    const minute =
      MIN_MINUTE + Math.floor(minuteUnit * (MAX_MINUTE - MIN_MINUTE + 1));

    scorers.push({
      name: scorer.display_name,
      minute,
    });
  }

  return scorers.sort((left, right) => left.minute - right.minute);
}

function averageRating(players: readonly MatchEnginePlayer[]): number | null {
  if (players.length === 0) {
    return null;
  }

  const totalRating = players.reduce((sum, player) => sum + player.rating, 0);
  return roundToOneDecimal(totalRating / players.length);
}

function roundToOneDecimal(value: number): number {
  return Math.round(value * 10) / 10;
}
