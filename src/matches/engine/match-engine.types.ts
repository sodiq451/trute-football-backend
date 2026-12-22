export interface MatchEnginePlayer {
  user_id: string;
  player_id: string;
  display_name: string;
  positions: string[];
  rating: number;
}

export interface MatchEngineTeam {
  user_id: string;
  username: string;
  players: MatchEnginePlayer[];
}

export interface MatchEngineInput {
  room_id: string;
  home: MatchEngineTeam;
  away: MatchEngineTeam;
}

export interface GoalScorer {
  name: string;
  minute: number;
}

export interface GeneratedMatchResult {
  home_score: number;
  away_score: number;
  home_scorers: GoalScorer[];
  away_scorers: GoalScorer[];
  home_rating: number | null;
  away_rating: number | null;
  commentary: string;
}
