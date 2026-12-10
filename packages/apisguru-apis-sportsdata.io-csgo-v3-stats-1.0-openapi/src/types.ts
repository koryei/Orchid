/**
 * Response models for the CS:GO v3 Stats API.
 *
 * Every interface mirrors one schema of
 * `specs/valid/apisguru-apis-sportsdata.io-csgo-v3-stats-1.0-openapi.json`.
 * Properties the document marks `nullable: false` are required; the rest are
 * optional and may be `null` when the provider has no value for them.
 */

/** A geographic area (country) a team, competition or player belongs to. */
export interface Area {
  AreaId: number;
  CountryCode?: string | null;
  Name?: string | null;
}

/** A single map of a game together with its per-player leaderboards. */
export interface GameMap {
  CurrentRound?: number | null;
  Leaderboards?: Leaderboard[];
  Name?: string | null;
  Number?: number | null;
  Status?: string | null;
  TeamAScore?: number | null;
  TeamBScore?: number | null;
}

/** Per-player statistics for one map of one game. */
export interface Leaderboard {
  Aces?: number | null;
  Assists?: number | null;
  AverageDamagePerRound?: number | null;
  Clutch1v2s?: number | null;
  Clutch1v3s?: number | null;
  Clutch1v4s?: number | null;
  Clutch1v5s?: number | null;
  DateTime?: string | null;
  Day?: string | null;
  Deaths?: number | null;
  EntryKills?: number | null;
  FantasyPoints?: number | null;
  GameId?: number | null;
  Games?: number | null;
  Headshots?: number | null;
  IsClosed: boolean;
  Kast?: number | null;
  Kills?: number | null;
  Maps?: number | null;
  MatchName?: string | null;
  Name?: string | null;
  Opponent?: string | null;
  OpponentId?: number | null;
  PlayerId?: number | null;
  QuadKills?: number | null;
  Rating?: number | null;
  Team?: string | null;
  TeamId?: number | null;
  Updated?: string | null;
  UpdatedUtc?: string | null;
}

/** A CS:GO game (match) between two teams. */
export interface Game {
  BestOf?: string | null;
  DateTime?: string | null;
  Day?: string | null;
  DrawMoneyLine?: number | null;
  GameId: number;
  Group?: string | null;
  IsClosed?: boolean | null;
  PointSpread?: number | null;
  RoundId: number;
  Season: number;
  SeasonType: number;
  Status?: string | null;
  TeamAId?: number | null;
  TeamAKey?: string | null;
  TeamAMoneyLine?: number | null;
  TeamAName?: string | null;
  TeamAPointSpreadPayout?: number | null;
  TeamAScore?: number | null;
  TeamBId?: number | null;
  TeamBKey?: string | null;
  TeamBMoneyLine?: number | null;
  TeamBName?: string | null;
  TeamBPointSpreadPayout?: number | null;
  TeamBScore?: number | null;
  Updated?: string | null;
  UpdatedUtc?: string | null;
  VenueId?: number | null;
  VenueType?: string | null;
  Week?: number | null;
  Winner?: string | null;
}

/** Box score of a game: the game itself plus the stats of each map. */
export interface BoxScore {
  Game?: Game;
  Maps?: GameMap[];
}

/** A CS:GO competition (league). */
export interface Competition {
  AreaId: number;
  AreaName?: string | null;
  CompetitionId: number;
  Format?: string | null;
  Gender?: string | null;
  Name?: string | null;
  PlayerStatsCoverage?: boolean | null;
  Seasons?: Season[];
  Type?: string | null;
}

/** A competition with its current season, games, seasons and teams. */
export interface CompetitionDetail {
  AreaId: number;
  AreaName?: string | null;
  CompetitionId: number;
  CurrentSeason?: Season;
  Format?: string | null;
  Games?: Game[];
  Gender?: string | null;
  Name?: string | null;
  PlayerStatsCoverage?: boolean | null;
  Seasons?: Season[];
  Teams?: TeamDetail[];
  Type?: string | null;
}

/** A round (stage) of a season. */
export interface Round {
  CurrentRound: boolean;
  CurrentWeek?: number | null;
  EndDate?: string | null;
  Name?: string | null;
  RoundId: number;
  Season: number;
  SeasonId: number;
  SeasonType: number;
  StartDate?: string | null;
  Type?: string | null;
}

/** A season of a competition, including its rounds. */
export interface Season {
  CompetitionId: number;
  CompetitionName?: string | null;
  CurrentSeason: boolean;
  EndDate?: string | null;
  Name?: string | null;
  Rounds?: Round[];
  Season: number;
  SeasonId: number;
  StartDate?: string | null;
}

/** A team participating in a season. */
export interface SeasonTeam {
  Active: boolean;
  Gender?: string | null;
  SeasonId: number;
  SeasonTeamId: number;
  Team?: Team;
  TeamId: number;
  TeamName?: string | null;
  Type?: string | null;
}

/** A row of a round standings table. */
export interface Standing {
  Games: number;
  Group?: string | null;
  Losses: number;
  Name?: string | null;
  Order?: number | null;
  Points: number;
  RoundId: number;
  ScoreAgainst: number;
  ScoreDifference: number;
  ScoreFor: number;
  StandingId: number;
  TeamId: number;
  Wins: number;
}

/** Summary information about a team. */
export interface Team {
  Active: boolean;
  AreaId?: number | null;
  AreaName?: string | null;
  Email?: string | null;
  Facebook?: string | null;
  Founded?: number | null;
  Gender?: string | null;
  Instagram?: string | null;
  Key?: string | null;
  Name?: string | null;
  PrimaryColor?: string | null;
  QuaternaryColor?: string | null;
  SecondaryColor?: string | null;
  ShortName?: string | null;
  TeamId: number;
  TertiaryColor?: string | null;
  Twitter?: string | null;
  Type?: string | null;
  Website?: string | null;
  YouTube?: string | null;
}

/** A team with its current roster. */
export interface TeamDetail {
  Active: boolean;
  AreaId?: number | null;
  AreaName?: string | null;
  Email?: string | null;
  Facebook?: string | null;
  Founded?: number | null;
  Gender?: string | null;
  Instagram?: string | null;
  Key?: string | null;
  Name?: string | null;
  Players?: Player[];
  PrimaryColor?: string | null;
  QuaternaryColor?: string | null;
  SecondaryColor?: string | null;
  ShortName?: string | null;
  TeamId: number;
  TertiaryColor?: string | null;
  Twitter?: string | null;
  Type?: string | null;
  Website?: string | null;
  YouTube?: string | null;
}

/** A player profile. */
export interface Player {
  BirthCity?: string | null;
  BirthCountry?: string | null;
  BirthDate?: string | null;
  CommonName?: string | null;
  FirstName?: string | null;
  Gender?: string | null;
  LastName?: string | null;
  MatchName?: string | null;
  Nationality?: string | null;
  PlayerId: number;
  Position?: string | null;
  Updated?: string | null;
}

/** A player's membership to a team over a period of time. */
export interface Membership {
  Active: boolean;
  EndDate?: string | null;
  MembershipId: number;
  PlayerId: number;
  PlayerName?: string | null;
  StartDate?: string | null;
  TeamArea?: string | null;
  TeamId: number;
  TeamName?: string | null;
  Updated?: string | null;
}

/** A venue where games are played. */
export interface Venue {
  Address?: string | null;
  Capacity?: number | null;
  City?: string | null;
  Country?: string | null;
  GeoLat?: number | null;
  GeoLong?: number | null;
  Name?: string | null;
  Nickname1?: string | null;
  Nickname2?: string | null;
  Open: boolean;
  Opened?: number | null;
  VenueId: number;
  Zip?: string | null;
}
