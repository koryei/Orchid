/**
 * Zero-dependency TypeScript SDK for the College Football Data API
 * (`apisguru-apis-collegefootballdata.com-4.4.12-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * A single compact route table drives both `SDK_ENDPOINTS` and the typed
 * method surface, keeping the minified gzipped bundle far below 5 KB.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Query-string parameter bag. */
export type QueryParams = Record<string, QueryValue>;

/** Arbitrary JSON value returned by loosely-typed endpoints. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** Arbitrary JSON object returned by loosely-typed endpoints. */
export interface JsonObject {
  [key: string]: JsonValue;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional API key sent as `Authorization: Bearer <key>`. */
  apiKey?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Upper bound applied to any single backoff delay in milliseconds (default 2000). */
  maxDelayMs?: number;
  /** OAuth-style token source enabling single-flight refresh on 401 (default none). */
  tokens?: TokenProvider;
  /** Scope key used for token lookups and single-flight refresh (default "default"). */
  tokenScope?: string;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/**
 * OAuth-style token source. `refresh` may be called concurrently by many
 * in-flight requests: {@link OrchidClient} guarantees a single-flight call.
 */
export interface TokenProvider {
  /** Current token for a scope, or `undefined` when none is cached. */
  getToken(scope: string): string | undefined | Promise<string | undefined>;
  /** Exchange a refresh token for a fresh access token. */
  refresh(scope: string): Promise<string>;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

/** Error thrown when every attempt of a request exceeded `timeoutMs`. */
export class TimeoutError extends ApiError {
  readonly timeoutMs: number;

  constructor(message: string, timeoutMs: number) {
    super(message, 408, { timeoutMs });
    this.name = "TimeoutError";
    this.timeoutMs = timeoutMs;
  }
}

/** A season calendar week. */
export interface Week {
  firstGameStart?: string;
  lastGameStart?: string;
  season?: number;
  seasonType?: string;
  week?: number;
}

/** A conference. */
export interface Conference {
  abbreviation?: string;
  classification?: string;
  id?: number;
  name?: string;
  short_name?: string;
}

/** A team. */
export interface Team {
  abbreviation?: string;
  alt_color?: string;
  alt_name_1?: string;
  alt_name_2?: string;
  alt_name_3?: string;
  classification?: string;
  color?: string;
  conference?: string;
  division?: string;
  id?: number;
  location?: JsonObject;
  logos?: string[];
  mascot?: string;
  school?: string;
  twitter?: string;
}

/** A venue. */
export interface Venue {
  capacity?: number;
  city?: string;
  country_code?: string;
  dome?: boolean;
  elevation?: number;
  grass?: boolean;
  id?: number;
  location?: JsonObject;
  name?: string;
  state?: string;
  timezone?: string;
  year_constructed?: number;
  zip?: string;
}

/** A play type. */
export interface PlayType {
  abbreviation?: string;
  id?: number;
  text?: string;
}

/** A play stat type. */
export interface PlayStatType {
  id?: number;
  name?: string;
}

/** An NFL draft position. */
export interface DraftPosition {
  abbreviation?: string;
  name?: string;
}

/** An NFL team as used by the draft endpoints. */
export interface DraftTeam {
  displayName?: string;
  location?: string;
  logo?: string;
  nickname?: string;
}

/** An NFL draft pick. */
export interface DraftPick {
  collegeAthleteId?: number;
  collegeConference?: string;
  collegeId?: number;
  collegeTeam?: string;
  height?: number;
  hometownInfo?: JsonObject;
  name?: string;
  nflAthleteId?: number;
  nflTeam?: string;
  overall?: number;
  pick?: number;
  position?: string;
  preDraftGrade?: number;
  preDraftPositionRanking?: number;
  preDraftRanking?: number;
  round?: number;
  weight?: number;
  year?: number;
}

/** A coach with season-by-season history. */
export interface Coach {
  first_name?: string;
  hire_date?: string;
  last_name?: string;
  seasons?: JsonObject[];
}

/** A game result. */
export interface Game {
  attendance?: number;
  away_conference?: string;
  away_division?: string;
  away_id?: number;
  away_line_scores?: number[];
  away_points?: number;
  away_post_win_prob?: number;
  away_postgame_elo?: number;
  away_pregame_elo?: number;
  away_team?: string;
  completed?: boolean;
  conference_game?: boolean;
  excitement_index?: number;
  highlights?: string;
  home_conference?: string;
  home_division?: string;
  home_id?: number;
  home_line_scores?: number[];
  home_points?: number;
  home_post_win_prob?: number;
  home_postgame_elo?: number;
  home_pregame_elo?: number;
  home_team?: string;
  id?: number;
  neutral_site?: boolean;
  notes?: string;
  season?: number;
  season_type?: string;
  start_date?: string;
  start_time_tbd?: boolean;
  venue?: string;
  venue_id?: number;
  week?: number;
}

/** Broadcast information for a game. */
export interface GameMedia {
  awayConference?: string;
  awayTeam?: string;
  homeConference?: string;
  homeTeam?: string;
  id?: number;
  isStartTimeTBD?: boolean;
  mediaType?: string;
  outlet?: string;
  season?: number;
  seasonType?: string;
  startTime?: string;
  week?: number;
}

/** Kickoff weather for a game. */
export interface GameWeather {
  awayConference?: string;
  awayTeam?: string;
  dewPoint?: number;
  gameIndoors?: boolean;
  homeConference?: string;
  homeTeam?: string;
  humidity?: number;
  id?: number;
  precipitation?: number;
  pressure?: number;
  season?: number;
  seasonType?: string;
  snowfall?: number;
  startTime?: string;
  temperature?: number;
  venue?: string;
  venueId?: number;
  weatherCondition?: string;
  weatherConditionCode?: number;
  week?: number;
  windDirection?: number;
  windSpeed?: number;
}

/** Closing betting lines for a game. */
export interface GameLines {
  awayConference?: string;
  awayScore?: number;
  awayTeam?: string;
  homeConference?: string;
  homeScore?: number;
  homeTeam?: string;
  id?: number;
  lines?: JsonObject[];
  season?: number;
  seasonType?: string;
  startDate?: string;
  week?: number;
}

/** A drive within a game. */
export interface Drive {
  defense?: string;
  defense_conference?: string;
  drive_number?: number;
  drive_result?: string;
  end_defense_score?: number;
  end_offense_score?: number;
  end_period?: number;
  end_time?: JsonObject;
  end_yardline?: number;
  end_yards_to_goal?: number;
  game_id?: number;
  id?: number;
  is_home_offense?: boolean;
  offense?: string;
  offense_conference?: string;
  plays?: number;
  scoring?: boolean;
  start_defense_score?: number;
  start_offense_score?: number;
  start_period?: number;
  start_time?: JsonObject;
  start_yardline?: number;
  start_yards_to_goal?: number;
  yards?: number;
}

/** A single play. */
export interface Play {
  away?: string;
  clock?: JsonObject;
  defense?: string;
  defense_conference?: string;
  defense_score?: number;
  defense_timeouts?: number;
  distance?: number;
  down?: number;
  drive_id?: number;
  drive_number?: number;
  game_id?: number;
  home?: string;
  id?: number;
  offense?: string;
  offense_conference?: string;
  offense_score?: number;
  offense_timeouts?: number;
  period?: number;
  play_number?: number;
  play_text?: string;
  play_type?: string;
  ppa?: number;
  scoring?: boolean;
  wallclock?: string;
  yard_line?: number;
  yards_gained?: number;
  yards_to_goal?: number;
}

/** A player statistic attached to a play. */
export interface PlayStat {
  athleteId?: number;
  athleteName?: string;
  clock?: JsonObject;
  conference?: string;
  distance?: number;
  down?: number;
  driveId?: number;
  gameId?: number;
  opponent?: string;
  opponentScore?: number;
  period?: number;
  playId?: number;
  season?: number;
  stat?: number;
  statType?: string;
  team?: string;
  teamScore?: number;
  week?: number;
  yardsToGoal?: number;
}

/** A win-probability point for a play. */
export interface PlayWP {
  away?: string;
  awayId?: number;
  awayScore?: number;
  distance?: number;
  down?: number;
  gamesId?: number;
  home?: string;
  homeBall?: boolean;
  homeId?: number;
  homeScore?: number;
  homeWinProb?: number;
  playId?: number;
  playNumber?: number;
  playText?: string;
  spread?: number;
  timeRemaining?: number;
  yardLine?: number;
}

/** A pregame win probability entry. */
export interface PregameWP {
  awayTeam?: string;
  gameId?: number;
  homeTeam?: string;
  homeWinProb?: number;
  season?: number;
  seasonType?: string;
  spread?: number;
  week?: number;
}

/** Team PPA metrics for a game. */
export interface GamePPA {
  conference?: string;
  defense?: JsonObject;
  gameId?: number;
  offense?: JsonObject;
  opponent?: string;
  season?: number;
  team?: string;
  week?: number;
}

/** Player PPA metrics for a game. */
export interface PlayerGamePPA {
  averagePPA?: JsonObject;
  name?: string;
  opponent?: string;
  position?: string;
  season?: number;
  team?: string;
  week?: number;
}

/** Player PPA metrics for a season. */
export interface PlayerSeasonPPA {
  averagePPA?: JsonObject;
  conference?: string;
  id?: number;
  name?: string;
  position?: string;
  season?: number;
  team?: string;
  totalPPA?: JsonObject;
}

/** Team PPA metrics for a season. */
export interface TeamPPA {
  conference?: string;
  defense?: JsonObject;
  offense?: JsonObject;
  season?: number;
  team?: string;
}

/** Predicted points for a yard line. */
export interface PredictedPoints {
  predictedPoints?: number;
  yardLine?: number;
}

/** A week of poll rankings. */
export interface RankingWeek {
  polls?: JsonObject[];
  season?: number;
  seasonType?: string;
  week?: number;
}

/** A roster player. */
export interface Player {
  first_name?: string;
  height?: number;
  home_city?: string;
  home_country?: string;
  home_county_fips?: string;
  home_latitude?: number;
  home_longitude?: number;
  home_state?: string;
  id?: number;
  jersey?: number;
  last_name?: string;
  position?: string;
  recruit_ids?: number[];
  team?: string;
  weight?: number;
  year?: number;
}

/** A player search hit. */
export interface PlayerSearchResult {
  firstName?: string;
  height?: number;
  hometown?: string;
  id?: number;
  jersey?: number;
  lastName?: string;
  name?: string;
  position?: string;
  team?: string;
  teamColor?: string;
  teamColorSecondary?: string;
  weight?: number;
}

/** A player season stat line. */
export interface PlayerSeasonStat {
  category?: string;
  conference?: string;
  player?: string;
  playerId?: number;
  season?: number;
  stat?: number;
  statType?: string;
  team?: string;
}

/** Player usage metrics. */
export interface PlayerUsage {
  conference?: string;
  id?: number;
  name?: string;
  position?: string;
  season?: number;
  team?: string;
  usage?: JsonObject;
}

/** A transfer-portal entry. */
export interface PortalPlayer {
  destination?: string;
  eligibility?: string;
  firstName?: string;
  lastName?: string;
  origin?: string;
  position?: string;
  rating?: number;
  season?: number;
  stars?: number;
  transferDate?: string;
}

/** Aggregated recruiting rating for a position group. */
export interface PositionGroupRecruitingRating {
  averageRating?: number;
  averageStars?: number;
  commits?: number;
  conference?: string;
  positionGroup?: string;
  team?: string;
  totalRating?: number;
}

/** A recruited player. */
export interface Recruit {
  athleteId?: number;
  city?: string;
  committedTo?: string;
  country?: string;
  height?: number;
  hometownInfo?: JsonObject;
  id?: number;
  name?: string;
  position?: string;
  ranking?: number;
  rating?: number;
  recruitType?: string;
  school?: string;
  stars?: number;
  stateProvince?: string;
  weight?: number;
  year?: number;
}

/** Returning production metrics for a team. */
export interface ReturningProduction {
  conference?: string;
  passingUsage?: number;
  percentPPA?: number;
  percentPassingPPA?: number;
  percentReceivingPPA?: number;
  percentRushingPPA?: number;
  receivingUsage?: number;
  rushingUsage?: number;
  season?: number;
  team?: string;
  totalPPA?: number;
  totalPassingPPA?: number;
  totalReceivingPPA?: number;
  totalRushingPPA?: number;
  usage?: number;
}

/** An Elo rating entry. */
export interface TeamEloRating {
  conference?: string;
  elo?: number;
  team?: string;
  year?: number;
}

/** A head-to-head matchup history. */
export interface TeamMatchup {
  endYear?: number;
  games?: JsonObject[];
  startYear?: number;
  team1?: string;
  team1Wins?: number;
  team2?: string;
  team2Wins?: number;
  ties?: number;
}

/** A team record for a season. */
export interface TeamRecord {
  awayGames?: JsonObject;
  conference?: string;
  conferenceGames?: JsonObject;
  division?: string;
  expectedWins?: number;
  homeGames?: JsonObject;
  team?: string;
  total?: JsonObject;
  year?: number;
}

/** A team recruiting ranking. */
export interface TeamRecruitingRank {
  points?: number;
  rank?: number;
  team?: string;
  year?: number;
}

/** An SP+ rating for a team. */
export interface TeamSPRating {
  conference?: string;
  defense?: JsonObject;
  offense?: JsonObject;
  ranking?: number;
  rating?: number;
  secondOrderWins?: number;
  sos?: number;
  specialTeams?: JsonObject;
  team?: string;
  year?: number;
}

/** An SP+ rating for a conference. */
export interface ConferenceSPRating {
  conference?: string;
  defense?: JsonObject;
  offense?: JsonObject;
  rating?: number;
  secondOrderWins?: number;
  sos?: number;
  specialTeams?: JsonObject;
  year?: number;
}

/** An SRS rating entry. */
export interface TeamSRSRating {
  conference?: string;
  division?: string;
  ranking?: number;
  rating?: number;
  team?: string;
  year?: number;
}

/** A team season statistic. */
export interface TeamSeasonStat {
  conference?: string;
  season?: number;
  statName?: string;
  statValue?: number;
  team?: string;
}

/** A team talent composite entry. */
export interface TeamTalent {
  school?: string;
  talent?: number;
  year?: number;
}

/** Filters accepted by `GET /calendar`. */
export interface CalendarParams {
  year: number;
}

/** Filters accepted by `GET /coaches`. */
export interface CoachesParams {
  firstName?: string;
  lastName?: string;
  team?: string;
  year?: number;
  minYear?: number;
  maxYear?: number;
}

/** Filters accepted by `GET /draft/picks`. */
export interface DraftPicksParams {
  year?: number;
  nflTeam?: string;
  college?: string;
  conference?: string;
  position?: string;
}

/** Filters accepted by `GET /drives`. */
export interface DrivesParams {
  seasonType?: string;
  year: number;
  week?: number;
  team?: string;
  offense?: string;
  defense?: string;
  conference?: string;
  offenseConference?: string;
  defenseConference?: string;
  classification?: string;
}

/** Filters accepted by `GET /games`. */
export interface GamesParams {
  year: number;
  week?: number;
  seasonType?: string;
  team?: string;
  home?: string;
  away?: string;
  conference?: string;
  division?: string;
  id?: number;
}

/** Filters accepted by `GET /games/media`. */
export interface GameMediaParams {
  year: number;
  week?: number;
  seasonType?: string;
  team?: string;
  conference?: string;
  mediaType?: string;
  classification?: string;
}

/** Filters accepted by `GET /games/players`. */
export interface PlayerGameStatsParams {
  year: number;
  week?: number;
  seasonType?: string;
  team?: string;
  conference?: string;
  category?: string;
  gameId?: number;
}

/** Filters accepted by `GET /games/teams`. */
export interface TeamGameStatsParams {
  year: number;
  week?: number;
  seasonType?: string;
  team?: string;
  conference?: string;
  gameId?: number;
  classification?: string;
}

/** Filters accepted by `GET /games/weather`. */
export interface GameWeatherParams {
  gameId?: number;
  year?: number;
  week?: number;
  seasonType?: string;
  team?: string;
  conference?: string;
  classification?: string;
}

/** Filters accepted by `GET /lines`. */
export interface LinesParams {
  gameId?: number;
  year?: number;
  week?: number;
  seasonType?: string;
  team?: string;
  home?: string;
  away?: string;
  conference?: string;
}

/** Filters accepted by `GET /metrics/wp/pregame`. */
export interface PregameWinProbabilitiesParams {
  year?: number;
  week?: number;
  team?: string;
  seasonType?: string;
}

/** Filters accepted by `GET /play/stats`. */
export interface PlayStatsParams {
  year?: number;
  week?: number;
  team?: string;
  gameId?: number;
  athleteId?: number;
  statTypeId?: number;
  seasonType?: string;
  conference?: string;
}

/** Filters accepted by `GET /player/returning`. */
export interface ReturningProductionParams {
  year?: number;
  team?: string;
  conference?: string;
}

/** Filters accepted by `GET /player/search`. */
export interface PlayerSearchParams {
  searchTerm: string;
  position?: string;
  team?: string;
  year?: number;
}

/** Filters accepted by `GET /player/usage`. */
export interface PlayerUsageParams {
  year: number;
  team?: string;
  conference?: string;
  position?: string;
  playerId?: number;
  excludeGarbageTime?: boolean;
}

/** Filters accepted by `GET /plays`. */
export interface PlaysParams {
  seasonType?: string;
  year: number;
  week: number;
  team?: string;
  offense?: string;
  defense?: string;
  conference?: string;
  offenseConference?: string;
  defenseConference?: string;
  playType?: number;
  classification?: string;
}

/** Filters accepted by `GET /ppa/games`. */
export interface GamePPAParams {
  year: number;
  week?: number;
  team?: string;
  conference?: string;
  excludeGarbageTime?: boolean;
  seasonType?: string;
}

/** Filters accepted by `GET /ppa/players/games`. */
export interface PlayerGamePPAParams {
  year?: number;
  week?: number;
  team?: string;
  position?: string;
  playerId?: number;
  threshold?: string;
  excludeGarbageTime?: boolean;
  seasonType?: string;
}

/** Filters accepted by `GET /ppa/players/season`. */
export interface PlayerSeasonPPAParams {
  year?: number;
  team?: string;
  conference?: string;
  position?: string;
  playerId?: number;
  threshold?: string;
  excludeGarbageTime?: boolean;
}

/** Filters accepted by `GET /ppa/predicted`. */
export interface PredictedPointsParams {
  down: number;
  distance: number;
}

/** Filters accepted by `GET /ppa/teams`. */
export interface TeamPPAParams {
  year?: number;
  team?: string;
  conference?: string;
  excludeGarbageTime?: boolean;
}

/** Filters accepted by `GET /rankings`. */
export interface RankingsParams {
  year: number;
  week?: number;
  seasonType?: string;
}

/** Filters accepted by `GET /ratings/elo`. */
export interface EloRatingsParams {
  year?: number;
  week?: number;
  team?: string;
  conference?: string;
}

/** Filters accepted by `GET /ratings/sp`. */
export interface SPRatingsParams {
  year?: number;
  team?: string;
}

/** Filters accepted by `GET /ratings/sp/conferences`. */
export interface ConferenceSPRatingsParams {
  year?: number;
  conference?: string;
}

/** Filters accepted by `GET /ratings/srs`. */
export interface SRSRatingsParams {
  year?: number;
  team?: string;
  conference?: string;
}

/** Filters accepted by `GET /records`. */
export interface TeamRecordsParams {
  year?: number;
  team?: string;
  conference?: string;
}

/** Filters accepted by `GET /recruiting/groups`. */
export interface RecruitingGroupsParams {
  startYear?: number;
  endYear?: number;
  team?: string;
  conference?: string;
}

/** Filters accepted by `GET /recruiting/players`. */
export interface RecruitingPlayersParams {
  year?: number;
  classification?: string;
  position?: string;
  state?: string;
  team?: string;
}

/** Filters accepted by `GET /recruiting/teams`. */
export interface RecruitingTeamsParams {
  year?: number;
  team?: string;
}

/** Filters accepted by `GET /roster`. */
export interface RosterParams {
  team?: string;
  year?: number;
}

/** Filters accepted by `GET /scoreboard`. */
export interface ScoreboardParams {
  classification?: string;
  conference?: string;
}

/** Filters accepted by `GET /stats/game/advanced`. */
export interface AdvancedTeamGameStatsParams {
  year?: number;
  week?: number;
  team?: string;
  opponent?: string;
  excludeGarbageTime?: boolean;
  seasonType?: string;
}

/** Filters accepted by `GET /stats/player/season`. */
export interface PlayerSeasonStatsParams {
  year: number;
  team?: string;
  conference?: string;
  startWeek?: number;
  endWeek?: number;
  seasonType?: string;
  category?: string;
}

/** Filters accepted by `GET /stats/season`. */
export interface TeamSeasonStatsParams {
  year?: number;
  team?: string;
  conference?: string;
  startWeek?: number;
  endWeek?: number;
}

/** Filters accepted by `GET /stats/season/advanced`. */
export interface AdvancedTeamSeasonStatsParams {
  year?: number;
  team?: string;
  excludeGarbageTime?: boolean;
  startWeek?: number;
  endWeek?: number;
}

/** Filters accepted by `GET /talent`. */
export interface TalentParams {
  year?: number;
}

/** Filters accepted by `GET /teams`. */
export interface TeamsParams {
  conference?: string;
}

/** Filters accepted by `GET /teams/fbs`. */
export interface FbsTeamsParams {
  year?: number;
}

/** Filters accepted by `GET /teams/matchup`. */
export interface TeamMatchupParams {
  team1: string;
  team2: string;
  minYear?: number;
  maxYear?: number;
}

/** Typed method surface, dispatched from the compact route table. */
export interface ApiMethods {
  getCalendar(p: CalendarParams, o?: RequestOptions): Promise<Week[]>;
  getCoaches(p?: CoachesParams, o?: RequestOptions): Promise<Coach[]>;
  getConferences(o?: RequestOptions): Promise<Conference[]>;
  getDraftPicks(p?: DraftPicksParams, o?: RequestOptions): Promise<DraftPick[]>;
  getNFLPositions(o?: RequestOptions): Promise<DraftPosition[]>;
  getNFLTeams(o?: RequestOptions): Promise<DraftTeam[]>;
  getDrives(p: DrivesParams, o?: RequestOptions): Promise<Drive[]>;
  getAdvancedBoxScore(p: { gameId: number }, o?: RequestOptions): Promise<JsonObject>;
  getGames(p: GamesParams, o?: RequestOptions): Promise<Game[]>;
  getGameMedia(p: GameMediaParams, o?: RequestOptions): Promise<GameMedia[]>;
  getPlayerGameStats(p: PlayerGameStatsParams, o?: RequestOptions): Promise<JsonObject[]>;
  getTeamGameStats(p: TeamGameStatsParams, o?: RequestOptions): Promise<JsonObject[]>;
  getGameWeather(p?: GameWeatherParams, o?: RequestOptions): Promise<GameWeather[]>;
  getLines(p?: LinesParams, o?: RequestOptions): Promise<GameLines[]>;
  getLivePlays(p: { id: number }, o?: RequestOptions): Promise<JsonObject>;
  getWinProbabilityData(p: { gameId: number }, o?: RequestOptions): Promise<PlayWP[]>;
  getPregameWinProbabilities(p?: PregameWinProbabilitiesParams, o?: RequestOptions): Promise<PregameWP[]>;
  getPlayStatTypes(o?: RequestOptions): Promise<PlayStatType[]>;
  getPlayStats(p?: PlayStatsParams, o?: RequestOptions): Promise<PlayStat[]>;
  getPlayTypes(o?: RequestOptions): Promise<PlayType[]>;
  getTransferPortal(p: { year: number }, o?: RequestOptions): Promise<PortalPlayer[]>;
  getReturningProduction(p?: ReturningProductionParams, o?: RequestOptions): Promise<ReturningProduction[]>;
  playerSearch(p: PlayerSearchParams, o?: RequestOptions): Promise<PlayerSearchResult[]>;
  getPlayerUsage(p: PlayerUsageParams, o?: RequestOptions): Promise<PlayerUsage[]>;
  getPlays(p: PlaysParams, o?: RequestOptions): Promise<Play[]>;
  getGamePPA(p: GamePPAParams, o?: RequestOptions): Promise<GamePPA[]>;
  getPlayerGamePPA(p?: PlayerGamePPAParams, o?: RequestOptions): Promise<PlayerGamePPA[]>;
  getPlayerSeasonPPA(p?: PlayerSeasonPPAParams, o?: RequestOptions): Promise<PlayerSeasonPPA[]>;
  getPredictedPoints(p: PredictedPointsParams, o?: RequestOptions): Promise<PredictedPoints[]>;
  getTeamPPA(p?: TeamPPAParams, o?: RequestOptions): Promise<TeamPPA[]>;
  getRankings(p: RankingsParams, o?: RequestOptions): Promise<RankingWeek[]>;
  getEloRatings(p?: EloRatingsParams, o?: RequestOptions): Promise<TeamEloRating[]>;
  getSPRatings(p?: SPRatingsParams, o?: RequestOptions): Promise<TeamSPRating[]>;
  getConferenceSPRatings(p?: ConferenceSPRatingsParams, o?: RequestOptions): Promise<ConferenceSPRating[]>;
  getSRSRatings(p?: SRSRatingsParams, o?: RequestOptions): Promise<TeamSRSRating[]>;
  getTeamRecords(p?: TeamRecordsParams, o?: RequestOptions): Promise<TeamRecord[]>;
  getRecruitingGroups(p?: RecruitingGroupsParams, o?: RequestOptions): Promise<PositionGroupRecruitingRating[]>;
  getRecruitingPlayers(p?: RecruitingPlayersParams, o?: RequestOptions): Promise<Recruit[]>;
  getRecruitingTeams(p?: RecruitingTeamsParams, o?: RequestOptions): Promise<TeamRecruitingRank[]>;
  getRoster(p?: RosterParams, o?: RequestOptions): Promise<Player[]>;
  getScoreboard(p?: ScoreboardParams, o?: RequestOptions): Promise<JsonObject[]>;
  getStatCategories(o?: RequestOptions): Promise<string[]>;
  getAdvancedTeamGameStats(p?: AdvancedTeamGameStatsParams, o?: RequestOptions): Promise<JsonObject[]>;
  getPlayerSeasonStats(p: PlayerSeasonStatsParams, o?: RequestOptions): Promise<PlayerSeasonStat[]>;
  getTeamSeasonStats(p?: TeamSeasonStatsParams, o?: RequestOptions): Promise<TeamSeasonStat[]>;
  getAdvancedTeamSeasonStats(p?: AdvancedTeamSeasonStatsParams, o?: RequestOptions): Promise<JsonObject[]>;
  getTalent(p?: TalentParams, o?: RequestOptions): Promise<TeamTalent[]>;
  getTeams(p?: TeamsParams, o?: RequestOptions): Promise<Team[]>;
  getFbsTeams(p?: FbsTeamsParams, o?: RequestOptions): Promise<Team[]>;
  getTeamMatchup(p: TeamMatchupParams, o?: RequestOptions): Promise<TeamMatchup>;
  getVenues(o?: RequestOptions): Promise<Venue[]>;
}

/** Compact `[path, operationId]` route table; every operation is a `GET`. */
const ROUTES: readonly (readonly [string, string])[] = [
  ["/calendar", "getCalendar"],
  ["/coaches", "getCoaches"],
  ["/conferences", "getConferences"],
  ["/draft/picks", "getDraftPicks"],
  ["/draft/positions", "getNFLPositions"],
  ["/draft/teams", "getNFLTeams"],
  ["/drives", "getDrives"],
  ["/game/box/advanced", "getAdvancedBoxScore"],
  ["/games", "getGames"],
  ["/games/media", "getGameMedia"],
  ["/games/players", "getPlayerGameStats"],
  ["/games/teams", "getTeamGameStats"],
  ["/games/weather", "getGameWeather"],
  ["/lines", "getLines"],
  ["/live/plays", "getLivePlays"],
  ["/metrics/wp", "getWinProbabilityData"],
  ["/metrics/wp/pregame", "getPregameWinProbabilities"],
  ["/play/stat/types", "getPlayStatTypes"],
  ["/play/stats", "getPlayStats"],
  ["/play/types", "getPlayTypes"],
  ["/player/portal", "getTransferPortal"],
  ["/player/returning", "getReturningProduction"],
  ["/player/search", "playerSearch"],
  ["/player/usage", "getPlayerUsage"],
  ["/plays", "getPlays"],
  ["/ppa/games", "getGamePPA"],
  ["/ppa/players/games", "getPlayerGamePPA"],
  ["/ppa/players/season", "getPlayerSeasonPPA"],
  ["/ppa/predicted", "getPredictedPoints"],
  ["/ppa/teams", "getTeamPPA"],
  ["/rankings", "getRankings"],
  ["/ratings/elo", "getEloRatings"],
  ["/ratings/sp", "getSPRatings"],
  ["/ratings/sp/conferences", "getConferenceSPRatings"],
  ["/ratings/srs", "getSRSRatings"],
  ["/records", "getTeamRecords"],
  ["/recruiting/groups", "getRecruitingGroups"],
  ["/recruiting/players", "getRecruitingPlayers"],
  ["/recruiting/teams", "getRecruitingTeams"],
  ["/roster", "getRoster"],
  ["/scoreboard", "getScoreboard"],
  ["/stats/categories", "getStatCategories"],
  ["/stats/game/advanced", "getAdvancedTeamGameStats"],
  ["/stats/player/season", "getPlayerSeasonStats"],
  ["/stats/season", "getTeamSeasonStats"],
  ["/stats/season/advanced", "getAdvancedTeamSeasonStats"],
  ["/talent", "getTalent"],
  ["/teams", "getTeams"],
  ["/teams/fbs", "getFbsTeams"],
  ["/teams/matchup", "getTeamMatchup"],
  ["/venues", "getVenues"],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([path, operationId]) => ({
  method: "GET",
  path,
  operationId,
}));

const BASE_URL = "https://api.collegefootballdata.com";
const RETRYABLE = new Set<number>([429, 502, 503, 504]);

function safeHeader(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Parse `Retry-After` as delay-seconds or an HTTP date. */
function retryAfterMs(response: Response): number | undefined {
  const raw = response.headers.get("Retry-After");
  if (raw === null || raw.trim() === "") {
    return undefined;
  }
  const seconds = Number(raw);
  if (Number.isFinite(seconds) && seconds >= 0) {
    return seconds * 1000;
  }
  const at = Date.parse(raw);
  if (Number.isFinite(at)) {
    return Math.max(0, at - Date.now());
  }
  return undefined;
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

/**
 * Typed client for the College Football Data API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.CFBD_KEY });
 * const teams = await client.getTeams({ conference: "SEC" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxDelayMs: number;
  private readonly tokens: TokenProvider | undefined;
  private readonly tokenScope: string;
  private readonly fetchFn: FetchLike;
  private readonly tokenCache = new Map<string, string>();
  private readonly flights = new Map<string, Promise<string>>();

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? BASE_URL;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.maxDelayMs = options.maxDelayMs ?? 2_000;
    this.tokens = options.tokens;
    this.tokenScope = options.tokenScope ?? "default";
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: QueryParams): URL {
    const base = this.baseUrl.replace(/\/+$/, "");
    const url = new URL(base + (path.startsWith("/") ? path : `/${path}`));
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Dispatch an arbitrary operation by method and path. */
  call<T>(method: string, path: string, query?: QueryParams, options: RequestOptions = {}): Promise<T> {
    return this.request<T>(method, path, query ?? {}, options);
  }

  /** Refresh the OAuth token for this client's scope with single-flight semantics. */
  refreshToken(): Promise<string> {
    const provider = this.tokens;
    const scope = this.tokenScope;
    const inFlight = this.flights.get(scope);
    if (inFlight) {
      return inFlight;
    }
    if (!provider) {
      return Promise.reject(new Error("No token provider configured"));
    }
    const flight = provider.refresh(scope).then(
      (token) => {
        this.tokenCache.set(scope, token);
        this.flights.delete(scope);
        return token;
      },
      (error: unknown) => {
        this.flights.delete(scope);
        throw error;
      }
    );
    this.flights.set(scope, flight);
    return flight;
  }

  private async currentToken(): Promise<string | undefined> {
    const provider = this.tokens;
    if (!provider) {
      return undefined;
    }
    const cached = this.tokenCache.get(this.tokenScope);
    if (cached !== undefined) {
      return cached;
    }
    const token = await provider.getToken(this.tokenScope);
    if (token !== undefined) {
      this.tokenCache.set(this.tokenScope, token);
    }
    return token;
  }

  private async attempt(
    method: string,
    path: string,
    url: URL,
    token: string | undefined,
    options: RequestOptions
  ): Promise<Response> {
    const controller = new AbortController();
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, this.timeoutMs);
    const forwardAbort = (): void => controller.abort();
    options.signal?.addEventListener("abort", forwardAbort, { once: true });
    if (options.signal?.aborted) {
      controller.abort();
    }
    try {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, safeHeader(value));
      }
      headers.set("Accept", "application/json");
      const bearer = token ?? this.apiKey;
      if (bearer !== undefined && bearer.length > 0) {
        headers.set("Authorization", safeHeader(`Bearer ${bearer}`));
      }
      return await this.fetchFn(url, { method, headers, signal: controller.signal });
    } catch (error) {
      if (timedOut) {
        throw new TimeoutError(`Request timed out after ${this.timeoutMs}ms for ${method} ${path}`, this.timeoutMs);
      }
      throw error;
    } finally {
      clearTimeout(timer);
      options.signal?.removeEventListener("abort", forwardAbort);
    }
  }

  private async request<T>(method: string, path: string, query: QueryParams, options: RequestOptions): Promise<T> {
    if (options.signal?.aborted) {
      throw new Error(`Request aborted before dispatch for ${method} ${path}`);
    }
    const url = this.buildUrl(path, query);
    let attempt = 0;
    let refreshed = false;

    for (;;) {
      const token = await this.currentToken();
      let response: Response;
      try {
        response = await this.attempt(method, path, url, token, options);
      } catch (error) {
        const canRetry = attempt < this.maxRetries && options.signal?.aborted !== true;
        if (canRetry) {
          attempt += 1;
          await sleep(Math.min(this.baseDelayMs * attempt, this.maxDelayMs));
          continue;
        }
        throw error;
      }

      let text: string;
      try {
        text = await response.text();
      } catch (error) {
        if (attempt < this.maxRetries) {
          attempt += 1;
          await sleep(Math.min(this.baseDelayMs * attempt, this.maxDelayMs));
          continue;
        }
        throw error;
      }

      if (response.ok) {
        return parseBody(text, true) as T;
      }

      const body = parseBody(text, false);
      if (response.status === 401 && this.tokens && !refreshed) {
        refreshed = true;
        await this.refreshToken();
        continue;
      }
      if (RETRYABLE.has(response.status) && attempt < this.maxRetries) {
        attempt += 1;
        const wait = retryAfterMs(response) ?? this.baseDelayMs * attempt;
        await sleep(Math.min(wait, this.maxDelayMs));
        continue;
      }
      throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, body);
    }
  }
}

/** Typed method surface (declarations only; implementations are table-driven). */
export interface OrchidClient extends ApiMethods {}

type RouteHandler = (this: OrchidClient, p?: QueryParams, o?: RequestOptions) => Promise<unknown>;

const methods = OrchidClient.prototype as unknown as Record<string, RouteHandler | undefined>;
for (const [path, operationId] of ROUTES) {
  methods[operationId] = function (this: OrchidClient, p?: QueryParams, o?: RequestOptions): Promise<unknown> {
    return this.call("GET", path, p ?? {}, o);
  };
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
