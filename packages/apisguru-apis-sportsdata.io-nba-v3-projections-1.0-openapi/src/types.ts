/**
 * Typed models for the NBA v3 Projections API, derived from the OpenAPI
 * component schemas. Every property is optional/nullable where the document
 * allows it, so decoding never lies about the wire format.
 */

/** `format` path parameter accepted by every operation. */
export type ResponseFormat = "XML" | "JSON";

/** A player slot in a team depth chart. */
export interface DepthChartEntry {
  DepthChartID?: number;
  DepthOrder?: number | null;
  Name?: string | null;
  PlayerID?: number | null;
  Position?: string | null;
  PositionCategory?: string | null;
  TeamID?: number;
  Updated?: string | null;
}

/** Depth chart of a single team. */
export interface TeamDepthChart {
  DepthCharts?: DepthChartEntry[];
  TeamID?: number;
}

/** One quarter of a game box score. */
export interface Quarter {
  AwayScore?: number | null;
  GameID?: number;
  HomeScore?: number | null;
  Name?: string | null;
  Number?: number;
  QuarterID?: number;
}

/** Playoff series metadata attached to a game. */
export interface Series {
  AwayTeamWins?: number;
  GameNumber?: number;
  HomeTeamWins?: number;
  MaxLength?: number;
}

/** A scheduled or completed NBA game. */
export interface Game {
  AlternateID?: number | null;
  Attendance?: number | null;
  AwayRotationNumber?: number | null;
  AwayTeam?: string | null;
  AwayTeamID?: number;
  AwayTeamMoneyLine?: number | null;
  AwayTeamScore?: number | null;
  Channel?: string | null;
  CrewChiefID?: number | null;
  DateTime?: string | null;
  DateTimeUTC?: string | null;
  Day?: string | null;
  GameEndDateTime?: string | null;
  GameID?: number;
  GlobalAwayTeamID?: number;
  GlobalGameID?: number;
  GlobalHomeTeamID?: number;
  HomeRotationNumber?: number | null;
  HomeTeam?: string | null;
  HomeTeamID?: number;
  HomeTeamMoneyLine?: number | null;
  HomeTeamScore?: number | null;
  IsClosed?: boolean;
  LastPlay?: string | null;
  NeutralVenue?: boolean | null;
  OverPayout?: number | null;
  OverUnder?: number | null;
  PointSpread?: number | null;
  PointSpreadAwayTeamMoneyLine?: number | null;
  PointSpreadHomeTeamMoneyLine?: number | null;
  Quarter?: string | null;
  Quarters?: Quarter[];
  RefereeID?: number | null;
  Season?: number;
  SeasonType?: number;
  SeriesInfo?: Series;
  StadiumID?: number | null;
  Status?: string | null;
  TimeRemainingMinutes?: number | null;
  TimeRemainingSeconds?: number | null;
  UmpireID?: number | null;
  UnderPayout?: number | null;
  Updated?: string | null;
}

/** A game included in a DFS slate. */
export interface DfsSlateGame {
  Game?: Game;
  GameID?: number | null;
  OperatorGameID?: number | null;
  RemovedByOperator?: boolean | null;
  SlateGameID?: number;
  SlateID?: number;
}

/** A player included in a DFS slate. */
export interface DfsSlatePlayer {
  OperatorPlayerID?: string | null;
  OperatorPlayerName?: string | null;
  OperatorPosition?: string | null;
  OperatorRosterSlots?: (string | null)[];
  OperatorSalary?: number | null;
  OperatorSlatePlayerID?: string | null;
  PlayerGameProjectionStatID?: number | null;
  PlayerID?: number | null;
  RemovedByOperator?: boolean | null;
  SlateGameID?: number | null;
  SlateID?: number;
  SlatePlayerID?: number;
  Team?: string | null;
  TeamID?: number | null;
}

/** A daily fantasy sports slate for a given date. */
export interface DfsSlate {
  DfsSlateGames?: DfsSlateGame[];
  DfsSlatePlayers?: DfsSlatePlayer[];
  IsMultiDaySlate?: boolean | null;
  NumberOfGames?: number | null;
  Operator?: string | null;
  OperatorDay?: string | null;
  OperatorGameType?: string | null;
  OperatorName?: string | null;
  OperatorSlateID?: number | null;
  OperatorStartTime?: string | null;
  RemovedByOperator?: boolean | null;
  SalaryCap?: number | null;
  SlateID?: number;
  SlateRosterSlots?: (string | null)[];
}

/** An NBA player, including injury details when injured. */
export interface Player {
  BirthCity?: string | null;
  BirthCountry?: string | null;
  BirthDate?: string | null;
  BirthState?: string | null;
  College?: string | null;
  DepthChartOrder?: number | null;
  DepthChartPosition?: string | null;
  DraftKingsName?: string | null;
  DraftKingsPlayerID?: number | null;
  Experience?: number | null;
  FanDuelName?: string | null;
  FanDuelPlayerID?: number | null;
  FantasyAlarmPlayerID?: number | null;
  FantasyDraftName?: string | null;
  FantasyDraftPlayerID?: number | null;
  FirstName?: string | null;
  GlobalTeamID?: number | null;
  Height?: number | null;
  HighSchool?: string | null;
  InjuryBodyPart?: string | null;
  InjuryNotes?: string | null;
  InjuryStartDate?: string | null;
  InjuryStatus?: string | null;
  Jersey?: number | null;
  LastName?: string | null;
  NbaDotComPlayerID?: number | null;
  PhotoUrl?: string | null;
  PlayerID?: number;
  Position?: string | null;
  PositionCategory?: string | null;
  RotoWirePlayerID?: number | null;
  RotoworldPlayerID?: number | null;
  Salary?: number | null;
  SportRadarPlayerID?: string | null;
  SportsDataID?: string | null;
  SportsDirectPlayerID?: number | null;
  StatsPlayerID?: number | null;
  Status?: string | null;
  Team?: string | null;
  TeamID?: number | null;
  UsaTodayHeadshotNoBackgroundUpdated?: string | null;
  UsaTodayHeadshotNoBackgroundUrl?: string | null;
  UsaTodayHeadshotUpdated?: string | null;
  UsaTodayHeadshotUrl?: string | null;
  UsaTodayPlayerID?: number | null;
  Weight?: number | null;
  XmlTeamPlayerID?: number | null;
  YahooName?: string | null;
  YahooPlayerID?: number | null;
}

/** A projected player box score for a single game. */
export interface PlayerGameProjection {
  Assists?: number | null;
  AssistsPercentage?: number | null;
  BlockedShots?: number | null;
  BlocksPercentage?: number | null;
  DateTime?: string | null;
  Day?: string | null;
  DefensiveRebounds?: number | null;
  DefensiveReboundsPercentage?: number | null;
  DoubleDoubles?: number | null;
  DraftKingsPosition?: string | null;
  DraftKingsSalary?: number | null;
  EffectiveFieldGoalsPercentage?: number | null;
  FanDuelPosition?: string | null;
  FanDuelSalary?: number | null;
  FantasyDataSalary?: number | null;
  FantasyDraftPosition?: string | null;
  FantasyDraftSalary?: number | null;
  FantasyPoints?: number | null;
  FantasyPointsDraftKings?: number | null;
  FantasyPointsFanDuel?: number | null;
  FantasyPointsFantasyDraft?: number | null;
  FantasyPointsYahoo?: number | null;
  FieldGoalsAttempted?: number | null;
  FieldGoalsMade?: number | null;
  FieldGoalsPercentage?: number | null;
  FreeThrowsAttempted?: number | null;
  FreeThrowsMade?: number | null;
  FreeThrowsPercentage?: number | null;
  GameID?: number | null;
  Games?: number | null;
  GlobalGameID?: number | null;
  GlobalOpponentID?: number | null;
  GlobalTeamID?: number | null;
  HomeOrAway?: string | null;
  InjuryBodyPart?: string | null;
  InjuryNotes?: string | null;
  InjuryStartDate?: string | null;
  InjuryStatus?: string | null;
  IsClosed?: boolean;
  IsGameOver?: boolean;
  LineupConfirmed?: boolean | null;
  LineupStatus?: string | null;
  Minutes?: number | null;
  Name?: string | null;
  OffensiveRebounds?: number | null;
  OffensiveReboundsPercentage?: number | null;
  Opponent?: string | null;
  OpponentID?: number | null;
  OpponentPositionRank?: number | null;
  OpponentRank?: number | null;
  PersonalFouls?: number | null;
  PlayerEfficiencyRating?: number | null;
  PlayerID?: number | null;
  PlusMinus?: number | null;
  Points?: number | null;
  Position?: string | null;
  Rebounds?: number | null;
  Season?: number | null;
  SeasonType?: number | null;
  Seconds?: number | null;
  Started?: number | null;
  StatID?: number;
  Steals?: number | null;
  StealsPercentage?: number | null;
  Team?: string | null;
  TeamID?: number | null;
  ThreePointersAttempted?: number | null;
  ThreePointersMade?: number | null;
  ThreePointersPercentage?: number | null;
  TotalReboundsPercentage?: number | null;
  TripleDoubles?: number | null;
  TrueShootingAttempts?: number | null;
  TrueShootingPercentage?: number | null;
  TurnOversPercentage?: number | null;
  Turnovers?: number | null;
  TwoPointersAttempted?: number | null;
  TwoPointersMade?: number | null;
  TwoPointersPercentage?: number | null;
  Updated?: string | null;
  UsageRatePercentage?: number | null;
  YahooPosition?: string | null;
  YahooSalary?: number | null;
}

/** A projected player stat line for a whole season. */
export interface PlayerSeasonProjection {
  Assists?: number | null;
  AssistsPercentage?: number | null;
  BlockedShots?: number | null;
  BlocksPercentage?: number | null;
  DefensiveRebounds?: number | null;
  DefensiveReboundsPercentage?: number | null;
  DoubleDoubles?: number | null;
  EffectiveFieldGoalsPercentage?: number | null;
  FantasyPoints?: number | null;
  FantasyPointsDraftKings?: number | null;
  FantasyPointsFanDuel?: number | null;
  FantasyPointsFantasyDraft?: number | null;
  FantasyPointsYahoo?: number | null;
  FieldGoalsAttempted?: number | null;
  FieldGoalsMade?: number | null;
  FieldGoalsPercentage?: number | null;
  FreeThrowsAttempted?: number | null;
  FreeThrowsMade?: number | null;
  FreeThrowsPercentage?: number | null;
  Games?: number | null;
  GlobalTeamID?: number | null;
  IsClosed?: boolean;
  LineupConfirmed?: boolean | null;
  LineupStatus?: string | null;
  Minutes?: number | null;
  Name?: string | null;
  OffensiveRebounds?: number | null;
  OffensiveReboundsPercentage?: number | null;
  PersonalFouls?: number | null;
  PlayerEfficiencyRating?: number | null;
  PlayerID?: number | null;
  PlusMinus?: number | null;
  Points?: number | null;
  Position?: string | null;
  Rebounds?: number | null;
  Season?: number | null;
  SeasonType?: number | null;
  Seconds?: number | null;
  Started?: number | null;
  StatID?: number;
  Steals?: number | null;
  StealsPercentage?: number | null;
  Team?: string | null;
  TeamID?: number | null;
  ThreePointersAttempted?: number | null;
  ThreePointersMade?: number | null;
  ThreePointersPercentage?: number | null;
  TotalReboundsPercentage?: number | null;
  TripleDoubles?: number | null;
  TrueShootingAttempts?: number | null;
  TrueShootingPercentage?: number | null;
  TurnOversPercentage?: number | null;
  Turnovers?: number | null;
  TwoPointersAttempted?: number | null;
  TwoPointersMade?: number | null;
  TwoPointersPercentage?: number | null;
  Updated?: string | null;
  UsageRatePercentage?: number | null;
}

/** A single player entry inside a starting lineup. */
export interface LineupPlayer {
  Confirmed?: boolean | null;
  FirstName?: string | null;
  LastName?: string | null;
  PlayerID?: number;
  Position?: string | null;
  Starting?: boolean | null;
  Team?: string | null;
  TeamID?: number;
}

/** Projected and confirmed starting lineups for one game. */
export interface StartingLineups {
  AwayLineup?: LineupPlayer[];
  AwayTeam?: string | null;
  AwayTeamID?: number | null;
  DateTime?: string | null;
  Day?: string | null;
  GameID?: number;
  HomeLineup?: LineupPlayer[];
  HomeTeam?: string | null;
  HomeTeamID?: number | null;
  Season?: number;
  SeasonType?: number;
  Status?: string | null;
}
