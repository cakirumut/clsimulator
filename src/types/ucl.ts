export type Position = 'GK' | 'DEF' | 'MID' | 'FWD';

export type Formation = '4-3-3' | '4-2-3-1' | '3-5-2' | '4-4-2';

export type Mentality = 'ATTACKING' | 'BALANCED' | 'COUNTER' | 'DEFENSIVE';

export type CrestPattern =
  | 'STRIPES'
  | 'HALVES'
  | 'SASH'
  | 'HOOPS'
  | 'SOLID_STAR'
  | 'CHEVRON'
  | 'CROSS'
  | 'DIAMOND';

export interface Player {
  id: string;
  name: string;
  number: number;
  position: Position;
  ovr: number;
  age: number;
  nationality: string;
}

export interface Team {
  id: string;
  name: string;
  shortName: string;
  country: string;
  countryCode: string;
  stadium: string;
  pot: 1 | 2 | 3 | 4;
  isPlayoffPath: boolean;
  attack: number;
  midfield: number;
  defense: number;
  ovr: number;
  defaultFormation: Formation;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  crestPattern: CrestPattern;
  stars?: number;
  footballDataId?: number;
  crestUrl?: string;
  dataSource?: 'football-data' | 'local';
  players: Player[];
}

export interface Tactics {
  formation: Formation;
  mentality: Mentality;
  starterIds: string[]; // 11 player IDs
}

export type MatchEventType =
  | 'GOAL'
  | 'OWN_GOAL'
  | 'YELLOW_CARD'
  | 'RED_CARD'
  | 'BIG_SAVE'
  | 'SUBSTITUTION'
  | 'WOODWORK';

export interface MatchEvent {
  id: string;
  minute: number;
  addedTime?: number;
  teamId: string;
  type: MatchEventType;
  playerId: string;
  playerName: string;
  assistPlayerId?: string;
  assistPlayerName?: string;
  xgValue?: number;
  description: string;
}

export interface TeamMatchStats {
  possession: number;
  shots: number;
  shotsOnTarget: number;
  xg: number;
  bigChances: number;
  passAccuracy: number;
  passesCompleted: number;
  corners: number;
  fouls: number;
  yellowCards: number;
  redCards: number;
  saves: number;
}

export interface PlayerMatchPerformance {
  playerId: string;
  teamId: string;
  name: string;
  position: Position;
  number: number;
  started: boolean;
  minutesPlayed: number;
  goals: number;
  assists: number;
  shots: number;
  xg: number;
  passAccuracy: number;
  yellowCards: number;
  redCards: number;
  saves: number;
  rating: number; // 1.0 - 10.0
  isMotm?: boolean;
}

export interface MomentumSlice {
  label: string; // e.g. "0-10'", "11-20'"
  homePressure: number; // 0 - 100
  awayPressure: number; // 0 - 100
}

export interface MatchAnalytics {
  homeStats: TeamMatchStats;
  awayStats: TeamMatchStats;
  momentum: MomentumSlice[];
  playerPerformances: PlayerMatchPerformance[];
  motmPlayerId: string;
}

export type MatchStage =
  | 'PLAYOFF_QUALIFIER'
  | 'LEAGUE'
  | 'KNOCKOUT_PLAYOFF'
  | 'ROUND_OF_16'
  | 'QUARTER_FINALS'
  | 'SEMI_FINALS'
  | 'FINAL';

export interface Match {
  id: string;
  stage: MatchStage;
  matchweek: number; // 1..8 for league, 1 or 2 for 2-legged knockout, 1 for final
  tieId?: string;
  homeTeamId: string;
  awayTeamId: string;
  played: boolean;
  homeScore: number;
  awayScore: number;
  extraTimeHome?: number;
  extraTimeAway?: number;
  penaltiesHome?: number;
  penaltiesAway?: number;
  winnerId?: string;
  events: MatchEvent[];
  analytics?: MatchAnalytics;
  homeFormation?: Formation;
  awayFormation?: Formation;
}

export interface StandingRow {
  rank: number;
  teamId: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDifference: number;
  points: number;
  form: ('W' | 'D' | 'L')[];
  zone: 'DIRECT_R16' | 'KNOCKOUT_PLAYOFF' | 'ELIMINATED';
}

export interface KnockoutTie {
  id: string;
  stage: Exclude<MatchStage, 'LEAGUE'>;
  roundIndex: number;
  team1Id: string; // Seeded / Home in 2nd leg (or Neutral Home in Final)
  team2Id: string;
  leg1MatchId: string;
  leg2MatchId?: string; // undefined for Final
  winnerId?: string;
  aggregateTeam1?: number;
  aggregateTeam2?: number;
  decidedBy?: 'AGGREGATE' | 'EXTRA_TIME' | 'PENALTIES';
}

export interface PlayerSeasonStats {
  playerId: string;
  playerName: string;
  teamId: string;
  position: Position;
  number: number;
  ovr: number;
  matchesPlayed: number;
  minutesPlayed: number;
  goals: number;
  assists: number;
  totalXg: number;
  shots: number;
  yellowCards: number;
  redCards: number;
  saves: number;
  avgRating: number;
  motmCount: number;
}

export type TournamentPhase =
  | 'TITLE'
  | 'TEAM_SELECT'
  | 'PLAYOFF_QUALIFIER'
  | 'LEAGUE_DRAW'
  | 'LEAGUE_PHASE'
  | 'KNOCKOUT_DRAW'
  | 'KNOCKOUT_PHASE'
  | 'SEASON_OVER';

export interface TournamentState {
  phase: TournamentPhase;
  userTeamId: string | null;
  startFromQualifiers: boolean;
  qualifiedTeamIds: string[]; // 36 teams in the League Phase
  eliminatedInQualifiersIds: string[];
  currentMatchweek: number; // 1..8 during league
  currentKnockoutStage: Exclude<MatchStage, 'LEAGUE'> | null;
  currentKnockoutLeg: 1 | 2;
  matches: Record<string, Match>;
  qualifierTieIds: string[];
  leagueMatchIdsByWeek: Record<number, string[]>; // 1..8 -> 18 match IDs
  knockoutTies: Record<string, KnockoutTie>;
  userTactics: Tactics | null;
  championTeamId: string | null;
  userEliminatedStage: MatchStage | null;
  drawCompletedPots: number; // 0..4 during draw ceremony
}
