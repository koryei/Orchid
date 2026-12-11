/**
 * Public type surface of the CBB v3 Stats SDK: OpenAPI response schemas and
 * client option/transport types. Pure types only (erased at build time) so the
 * runtime bundle stays tiny.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Response format accepted by every operation's `{format}` path segment. */
export type ResponseFormat = "JSON" | "XML";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Values accepted for a path template segment. */
export type PathParams = Record<string, string | number | undefined>;

/** Constructor options for `OrchidClient`. */
export interface ClientOptions {
  /** API root; defaults to the OpenAPI server `https://azure-api.sportsdata.io/v3/cbb/stats`. */
  baseUrl?: string;
  /** Subscription key sent as `Ocp-Apim-Subscription-Key` (or `key` when `apiKeyIn` is `"query"`). */
  apiKey?: string;
  /** Where the subscription key is transmitted (default `"header"`). */
  apiKeyIn?: "header" | "query";
  /** Default `{format}` path value (default `"JSON"`). */
  format?: ResponseFormat;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** `Period` schema. */
export interface Period {
  readonly PeriodID: number;
  readonly GameID: number;
  readonly Number: number;
  readonly AwayScore?: number;
  readonly HomeScore?: number;
  readonly Name?: string;
  readonly Type?: string;
}

/** `Stadium` schema. */
export interface Stadium {
  readonly StadiumID: number;
  readonly Active: boolean;
  readonly Address?: string;
  readonly Capacity?: number;
  readonly City?: string;
  readonly Country?: string;
  readonly GeoLat?: number;
  readonly GeoLong?: number;
  readonly Name?: string;
  readonly State?: string;
  readonly Zip?: string;
}

/** `Team` schema. */
export interface Team {
  readonly TeamID: number;
  readonly GlobalTeamID: number;
  readonly Active: boolean;
  readonly ApRank?: number;
  readonly Conference?: string;
  readonly ConferenceID?: number;
  readonly ConferenceLosses?: number;
  readonly ConferenceWins?: number;
  readonly Key?: string;
  readonly Losses?: number;
  readonly Name?: string;
  readonly School?: string;
  readonly ShortDisplayName?: string;
  readonly Stadium?: Stadium;
  readonly TeamLogoUrl?: string;
  readonly Wins?: number;
}

/** `Conference` schema. */
export interface Conference {
  readonly ConferenceID: number;
  readonly Name?: string;
  readonly Teams?: readonly Team[];
}

/** `Season` schema. */
export interface Season {
  readonly Season: number;
  readonly EndYear: number;
  readonly StartYear: number;
  readonly ApiSeason?: string;
  readonly Description?: string;
  readonly PostSeasonStartDate?: string;
  readonly RegularSeasonStartDate?: string;
}

/** `BoxScore` schema. */
export interface BoxScore {
  readonly Game?: Game;
  readonly Periods?: readonly Period[];
  readonly PlayerGames?: readonly PlayerGame[];
  readonly TeamGames?: readonly TeamGame[];
}

/** `Player` schema. */
export interface Player {
  readonly PlayerID: number;
  readonly BirthCity?: string;
  readonly BirthState?: string;
  readonly Class?: string;
  readonly FantasyAlarmPlayerID?: number;
  readonly FirstName?: string;
  readonly GlobalTeamID?: number;
  readonly Height?: number;
  readonly HighSchool?: string;
  readonly InjuryBodyPart?: string;
  readonly InjuryNotes?: string;
  readonly InjuryStartDate?: string;
  readonly InjuryStatus?: string;
  readonly Jersey?: number;
  readonly LastName?: string;
  readonly Position?: string;
  readonly RotoWirePlayerID?: number;
  readonly RotoworldPlayerID?: number;
  readonly SportRadarPlayerID?: string;
  readonly Team?: string;
  readonly TeamID?: number;
  readonly Weight?: number;
}

/** `Game` schema. */
export interface Game {
  readonly GameID: number;
  readonly GlobalGameID: number;
  readonly Season: number;
  readonly SeasonType: number;
  readonly IsClosed: boolean;
  readonly Attendance?: number;
  readonly AwayPointSpreadPayout?: number;
  readonly AwayRotationNumber?: number;
  readonly AwayTeam?: string;
  readonly AwayTeamID?: number;
  readonly AwayTeamMoneyLine?: number;
  readonly AwayTeamPreviousGameID?: number;
  readonly AwayTeamPreviousGlobalGameID?: number;
  readonly AwayTeamScore?: number;
  readonly AwayTeamSeed?: number;
  readonly BottomTeamPreviousGameId?: number;
  readonly Bracket?: string;
  readonly Channel?: string;
  readonly DateTime?: string;
  readonly DateTimeUTC?: string;
  readonly Day?: string;
  readonly GameEndDateTime?: string;
  readonly GlobalAwayTeamID?: number;
  readonly GlobalHomeTeamID?: number;
  readonly HomePointSpreadPayout?: number;
  readonly HomeRotationNumber?: number;
  readonly HomeTeam?: string;
  readonly HomeTeamID?: number;
  readonly HomeTeamMoneyLine?: number;
  readonly HomeTeamPreviousGameID?: number;
  readonly HomeTeamPreviousGlobalGameID?: number;
  readonly HomeTeamScore?: number;
  readonly HomeTeamSeed?: number;
  readonly NeutralVenue?: boolean;
  readonly OverPayout?: number;
  readonly OverUnder?: number;
  readonly Period?: string;
  readonly Periods?: readonly Period[];
  readonly PointSpread?: number;
  readonly Round?: number;
  readonly Stadium?: Stadium;
  readonly Status?: string;
  readonly TimeRemainingMinutes?: number;
  readonly TimeRemainingSeconds?: number;
  readonly TopTeamPreviousGameId?: number;
  readonly TournamentDisplayOrder?: number;
  readonly TournamentDisplayOrderForHomeTeam?: string;
  readonly TournamentID?: number;
  readonly UnderPayout?: number;
  readonly Updated?: string;
}

/** `PlayerGame` schema. */
export interface PlayerGame {
  readonly StatID: number;
  readonly IsGameOver: boolean;
  readonly Assists?: number;
  readonly AssistsPercentage?: number;
  readonly BlockedShots?: number;
  readonly BlocksPercentage?: number;
  readonly DateTime?: string;
  readonly Day?: string;
  readonly DefensiveRebounds?: number;
  readonly DefensiveReboundsPercentage?: number;
  readonly DraftKingsPosition?: string;
  readonly DraftKingsSalary?: number;
  readonly EffectiveFieldGoalsPercentage?: number;
  readonly FanDuelPosition?: string;
  readonly FanDuelSalary?: number;
  readonly FantasyDataSalary?: number;
  readonly FantasyPoints?: number;
  readonly FantasyPointsDraftKings?: number;
  readonly FantasyPointsFanDuel?: number;
  readonly FantasyPointsYahoo?: number;
  readonly FieldGoalsAttempted?: number;
  readonly FieldGoalsMade?: number;
  readonly FieldGoalsPercentage?: number;
  readonly FreeThrowsAttempted?: number;
  readonly FreeThrowsMade?: number;
  readonly FreeThrowsPercentage?: number;
  readonly GameID?: number;
  readonly Games?: number;
  readonly GlobalGameID?: number;
  readonly GlobalOpponentID?: number;
  readonly GlobalTeamID?: number;
  readonly HomeOrAway?: string;
  readonly InjuryBodyPart?: string;
  readonly InjuryNotes?: string;
  readonly InjuryStartDate?: string;
  readonly InjuryStatus?: string;
  readonly Minutes?: number;
  readonly Name?: string;
  readonly OffensiveRebounds?: number;
  readonly OffensiveReboundsPercentage?: number;
  readonly Opponent?: string;
  readonly OpponentID?: number;
  readonly OpponentPositionRank?: number;
  readonly OpponentRank?: number;
  readonly PersonalFouls?: number;
  readonly PlayerEfficiencyRating?: number;
  readonly PlayerID?: number;
  readonly Points?: number;
  readonly Position?: string;
  readonly Rebounds?: number;
  readonly Season?: number;
  readonly SeasonType?: number;
  readonly Steals?: number;
  readonly StealsPercentage?: number;
  readonly Team?: string;
  readonly TeamID?: number;
  readonly ThreePointersAttempted?: number;
  readonly ThreePointersMade?: number;
  readonly ThreePointersPercentage?: number;
  readonly TotalReboundsPercentage?: number;
  readonly TrueShootingAttempts?: number;
  readonly TrueShootingPercentage?: number;
  readonly TurnOversPercentage?: number;
  readonly Turnovers?: number;
  readonly TwoPointersAttempted?: number;
  readonly TwoPointersMade?: number;
  readonly TwoPointersPercentage?: number;
  readonly Updated?: string;
  readonly UsageRatePercentage?: number;
  readonly YahooPosition?: string;
  readonly YahooSalary?: number;
}

/** `PlayerGameProjection` schema (identical field set to `PlayerGame`). */
export type PlayerGameProjection = PlayerGame;

/** `PlayerSeason` schema. */
export interface PlayerSeason {
  readonly StatID: number;
  readonly Assists?: number;
  readonly AssistsPercentage?: number;
  readonly BlockedShots?: number;
  readonly BlocksPercentage?: number;
  readonly DefensiveRebounds?: number;
  readonly DefensiveReboundsPercentage?: number;
  readonly EffectiveFieldGoalsPercentage?: number;
  readonly FantasyPoints?: number;
  readonly FantasyPointsDraftKings?: number;
  readonly FantasyPointsFanDuel?: number;
  readonly FantasyPointsYahoo?: number;
  readonly FieldGoalsAttempted?: number;
  readonly FieldGoalsMade?: number;
  readonly FieldGoalsPercentage?: number;
  readonly FreeThrowsAttempted?: number;
  readonly FreeThrowsMade?: number;
  readonly FreeThrowsPercentage?: number;
  readonly Games?: number;
  readonly GlobalTeamID?: number;
  readonly Minutes?: number;
  readonly Name?: string;
  readonly OffensiveRebounds?: number;
  readonly OffensiveReboundsPercentage?: number;
  readonly PersonalFouls?: number;
  readonly PlayerEfficiencyRating?: number;
  readonly PlayerID?: number;
  readonly Points?: number;
  readonly Position?: string;
  readonly Rebounds?: number;
  readonly Season?: number;
  readonly SeasonType?: number;
  readonly Steals?: number;
  readonly StealsPercentage?: number;
  readonly Team?: string;
  readonly TeamID?: number;
  readonly ThreePointersAttempted?: number;
  readonly ThreePointersMade?: number;
  readonly ThreePointersPercentage?: number;
  readonly TotalReboundsPercentage?: number;
  readonly TrueShootingAttempts?: number;
  readonly TrueShootingPercentage?: number;
  readonly TurnOversPercentage?: number;
  readonly Turnovers?: number;
  readonly TwoPointersAttempted?: number;
  readonly TwoPointersMade?: number;
  readonly TwoPointersPercentage?: number;
  readonly Updated?: string;
  readonly UsageRatePercentage?: number;
}

/** `TeamGame` schema. */
export interface TeamGame {
  readonly StatID: number;
  readonly IsGameOver: boolean;
  readonly Assists?: number;
  readonly AssistsPercentage?: number;
  readonly BlockedShots?: number;
  readonly BlocksPercentage?: number;
  readonly ConferenceLosses?: number;
  readonly ConferenceWins?: number;
  readonly DateTime?: string;
  readonly Day?: string;
  readonly DefensiveRebounds?: number;
  readonly DefensiveReboundsPercentage?: number;
  readonly EffectiveFieldGoalsPercentage?: number;
  readonly FantasyPoints?: number;
  readonly FantasyPointsDraftKings?: number;
  readonly FantasyPointsFanDuel?: number;
  readonly FantasyPointsYahoo?: number;
  readonly FieldGoalsAttempted?: number;
  readonly FieldGoalsMade?: number;
  readonly FieldGoalsPercentage?: number;
  readonly FreeThrowsAttempted?: number;
  readonly FreeThrowsMade?: number;
  readonly FreeThrowsPercentage?: number;
  readonly GameID?: number;
  readonly Games?: number;
  readonly GlobalGameID?: number;
  readonly GlobalOpponentID?: number;
  readonly GlobalTeamID?: number;
  readonly HomeOrAway?: string;
  readonly Losses?: number;
  readonly Minutes?: number;
  readonly Name?: string;
  readonly OffensiveRebounds?: number;
  readonly OffensiveReboundsPercentage?: number;
  readonly Opponent?: string;
  readonly OpponentID?: number;
  readonly PersonalFouls?: number;
  readonly PlayerEfficiencyRating?: number;
  readonly Points?: number;
  readonly Possessions?: number;
  readonly Rebounds?: number;
  readonly Season?: number;
  readonly SeasonType?: number;
  readonly Steals?: number;
  readonly StealsPercentage?: number;
  readonly Team?: string;
  readonly TeamID?: number;
  readonly ThreePointersAttempted?: number;
  readonly ThreePointersMade?: number;
  readonly ThreePointersPercentage?: number;
  readonly TotalReboundsPercentage?: number;
  readonly TrueShootingAttempts?: number;
  readonly TrueShootingPercentage?: number;
  readonly TurnOversPercentage?: number;
  readonly Turnovers?: number;
  readonly TwoPointersAttempted?: number;
  readonly TwoPointersMade?: number;
  readonly TwoPointersPercentage?: number;
  readonly Updated?: string;
  readonly UsageRatePercentage?: number;
  readonly Wins?: number;
}

/** `TeamSeason` schema. */
export interface TeamSeason {
  readonly StatID: number;
  readonly Assists?: number;
  readonly AssistsPercentage?: number;
  readonly BlockedShots?: number;
  readonly BlocksPercentage?: number;
  readonly ConferenceLosses?: number;
  readonly ConferenceWins?: number;
  readonly DefensiveRebounds?: number;
  readonly DefensiveReboundsPercentage?: number;
  readonly EffectiveFieldGoalsPercentage?: number;
  readonly FantasyPoints?: number;
  readonly FantasyPointsDraftKings?: number;
  readonly FantasyPointsFanDuel?: number;
  readonly FantasyPointsYahoo?: number;
  readonly FieldGoalsAttempted?: number;
  readonly FieldGoalsMade?: number;
  readonly FieldGoalsPercentage?: number;
  readonly FreeThrowsAttempted?: number;
  readonly FreeThrowsMade?: number;
  readonly FreeThrowsPercentage?: number;
  readonly Games?: number;
  readonly GlobalTeamID?: number;
  readonly Losses?: number;
  readonly Minutes?: number;
  readonly Name?: string;
  readonly OffensiveRebounds?: number;
  readonly OffensiveReboundsPercentage?: number;
  readonly PersonalFouls?: number;
  readonly PlayerEfficiencyRating?: number;
  readonly Points?: number;
  readonly Possessions?: number;
  readonly Rebounds?: number;
  readonly Season?: number;
  readonly SeasonType?: number;
  readonly Steals?: number;
  readonly StealsPercentage?: number;
  readonly Team?: string;
  readonly TeamID?: number;
  readonly ThreePointersAttempted?: number;
  readonly ThreePointersMade?: number;
  readonly ThreePointersPercentage?: number;
  readonly TotalReboundsPercentage?: number;
  readonly TrueShootingAttempts?: number;
  readonly TrueShootingPercentage?: number;
  readonly TurnOversPercentage?: number;
  readonly Turnovers?: number;
  readonly TwoPointersAttempted?: number;
  readonly TwoPointersMade?: number;
  readonly TwoPointersPercentage?: number;
  readonly Updated?: string;
  readonly UsageRatePercentage?: number;
  readonly Wins?: number;
}

/** `Tournament` schema. */
export interface Tournament {
  readonly TournamentID: number;
  readonly Season: number;
  readonly Games?: readonly Game[];
  readonly LeftBottomBracketConference?: string;
  readonly LeftTopBracketConference?: string;
  readonly Location?: string;
  readonly Name?: string;
  readonly RightBottomBracketConference?: string;
  readonly RightTopBracketConference?: string;
}
