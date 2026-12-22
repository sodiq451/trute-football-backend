import { deterministicIndex } from './deterministic-random';
import {
  GoalScorer,
  MatchEnginePlayer,
  MatchEngineTeam,
} from './match-engine.types';

interface CommentaryInput {
  room_id: string;
  home: MatchEngineTeam;
  away: MatchEngineTeam;
  home_score: number;
  away_score: number;
  home_scorers: GoalScorer[];
  away_scorers: GoalScorer[];
}

interface CommentaryNames {
  home: string;
  away: string;
  score: string;
  topOutfield: string;
  topMidfielder: string;
  topGoalkeeper: string;
  topScorer: string;
}

type CommentaryTemplate = (names: CommentaryNames) => string;

const MIDFIELD_POSITIONS = new Set(['CDM', 'CM', 'CAM', 'LM', 'RM']);

const GOALLESS_TEMPLATES: CommentaryTemplate[] = [
  (names) =>
    `${names.home} and ${names.away} played out a goalless draw. ${names.topOutfield} was the sharpest outfielder on the pitch, ${names.topMidfielder} kept things moving in midfield, and ${names.topGoalkeeper} stood firm in goal.`,
  (names) =>
    `Neither side could break through as ${names.home} and ${names.away} finished ${names.score}. ${names.topGoalkeeper} impressed between the posts, ${names.topMidfielder} dictated the tempo, and ${names.topOutfield} carried the biggest threat.`,
  (names) =>
    `A tight contest between ${names.home} and ${names.away} ended without a goal. ${names.topMidfielder} ran the midfield, ${names.topOutfield} asked the most questions up top, and ${names.topGoalkeeper} kept the sheet clean.`,
];

const DRAW_TEMPLATES: CommentaryTemplate[] = [
  (names) =>
    `${names.home} and ${names.away} shared the points in a ${names.score} draw. ${names.topScorer} found the net, while ${names.topMidfielder} controlled midfield, ${names.topOutfield} was a constant outlet, and ${names.topGoalkeeper} held firm at the back.`,
  (names) =>
    `Honours were even at ${names.score} between ${names.home} and ${names.away}. ${names.topOutfield} drove the attack, ${names.topScorer} got on the scoresheet, ${names.topMidfielder} linked play well, and ${names.topGoalkeeper} made key stops.`,
];

const HOME_WIN_TEMPLATES: CommentaryTemplate[] = [
  (names) =>
    `${names.home} edged ${names.away} ${names.score}. ${names.topScorer} led the scoring, ${names.topOutfield} was the standout outfield player, ${names.topMidfielder} dictated the midfield, and ${names.topGoalkeeper} protected the lead.`,
  (names) =>
    `${names.home} took a ${names.score} win over ${names.away}. ${names.topMidfielder} pulled the strings, ${names.topGoalkeeper} came up with crucial saves, ${names.topOutfield} was everywhere, and ${names.topScorer} made the difference in front of goal.`,
  (names) =>
    `A ${names.score} victory for ${names.home} over ${names.away}. ${names.topScorer} finished the chances, ${names.topOutfield} set the tone, ${names.topMidfielder} kept the team ticking, and ${names.topGoalkeeper} stood tall late on.`,
];

const AWAY_WIN_TEMPLATES: CommentaryTemplate[] = [
  (names) =>
    `${names.away} came away from ${names.home} with a ${names.score} win. ${names.topScorer} led the scoring, ${names.topOutfield} was the standout outfield player, ${names.topMidfielder} dictated the midfield, and ${names.topGoalkeeper} protected the lead.`,
  (names) =>
    `${names.away} defeated ${names.home} ${names.score}. ${names.topMidfielder} pulled the strings, ${names.topGoalkeeper} came up with crucial saves, ${names.topOutfield} was everywhere, and ${names.topScorer} made the difference in front of goal.`,
  (names) =>
    `A ${names.score} victory for ${names.away} at ${names.home}. ${names.topScorer} finished the chances, ${names.topOutfield} set the tone, ${names.topMidfielder} kept the team ticking, and ${names.topGoalkeeper} stood tall late on.`,
];

export function buildCommentary(input: CommentaryInput): string {
  const allPlayers = [...input.home.players, ...input.away.players];
  const outfieldPlayers = allPlayers.filter(
    (player) => !player.positions.includes('GK'),
  );
  const midfielders = allPlayers.filter((player) =>
    player.positions.some((position) => MIDFIELD_POSITIONS.has(position)),
  );
  const goalkeepers = allPlayers.filter((player) =>
    player.positions.includes('GK'),
  );

  const topOutfield =
    pickBestPlayer(outfieldPlayers) ?? pickBestPlayer(allPlayers);
  const topMidfielder = pickBestPlayer(midfielders) ?? topOutfield;
  const topGoalkeeper = pickBestPlayer(goalkeepers);
  const topScorerName = pickTopScorerName([
    ...input.home_scorers,
    ...input.away_scorers,
  ]);

  const names: CommentaryNames = {
    home: input.home.username,
    away: input.away.username,
    score: `${input.home_score}-${input.away_score}`,
    topOutfield: topOutfield?.display_name ?? 'the standout outfielder',
    topMidfielder: topMidfielder?.display_name ?? 'the midfield anchor',
    topGoalkeeper: topGoalkeeper?.display_name ?? 'the goalkeeper',
    topScorer:
      topScorerName ?? topOutfield?.display_name ?? 'the standout performer',
  };

  const templates = chooseTemplates(input.home_score, input.away_score);
  const templateIndex = deterministicIndex(
    `${input.room_id}:commentary`,
    templates.length,
  );
  return templates[templateIndex](names);
}

function chooseTemplates(
  homeScore: number,
  awayScore: number,
): CommentaryTemplate[] {
  if (homeScore === 0 && awayScore === 0) {
    return GOALLESS_TEMPLATES;
  }
  if (homeScore === awayScore) {
    return DRAW_TEMPLATES;
  }
  if (homeScore > awayScore) {
    return HOME_WIN_TEMPLATES;
  }
  return AWAY_WIN_TEMPLATES;
}

function pickBestPlayer(
  players: readonly MatchEnginePlayer[],
): MatchEnginePlayer | null {
  if (players.length === 0) {
    return null;
  }

  const sortedPlayers = [...players].sort((left, right) => {
    if (right.rating !== left.rating) {
      return right.rating - left.rating;
    }
    return left.display_name.localeCompare(right.display_name);
  });

  return sortedPlayers[0];
}

function pickTopScorerName(scorers: readonly GoalScorer[]): string | null {
  if (scorers.length === 0) {
    return null;
  }

  const goalCountByName = new Map<string, number>();
  for (const scorer of scorers) {
    goalCountByName.set(
      scorer.name,
      (goalCountByName.get(scorer.name) ?? 0) + 1,
    );
  }

  const rankedScorers = [...goalCountByName.entries()].sort((left, right) => {
    if (right[1] !== left[1]) {
      return right[1] - left[1];
    }
    return left[0].localeCompare(right[0]);
  });

  return rankedScorers[0]?.[0] ?? null;
}
