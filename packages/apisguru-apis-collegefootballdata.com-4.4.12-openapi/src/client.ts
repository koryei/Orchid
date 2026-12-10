/**
 * Zero-dependency TypeScript SDK for the College Football Data API
 * (`apisguru-apis-collegefootballdata.com-4.4.12-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/calendar", operationId: "getCalendar" },
  { method: "GET", path: "/coaches", operationId: "getCoaches" },
  { method: "GET", path: "/conferences", operationId: "getConferences" },
  { method: "GET", path: "/draft/picks", operationId: "getDraftPicks" },
  { method: "GET", path: "/draft/positions", operationId: "getNFLPositions" },
  { method: "GET", path: "/draft/teams", operationId: "getNFLTeams" },
  { method: "GET", path: "/drives", operationId: "getDrives" },
  { method: "GET", path: "/game/box/advanced", operationId: "getAdvancedBoxScore" },
  { method: "GET", path: "/games", operationId: "getGames" },
  { method: "GET", path: "/games/media", operationId: "getGameMedia" },
  { method: "GET", path: "/games/players", operationId: "getPlayerGameStats" },
  { method: "GET", path: "/games/teams", operationId: "getTeamGameStats" },
  { method: "GET", path: "/games/weather", operationId: "getGameWeather" },
  { method: "GET", path: "/lines", operationId: "getLines" },
  { method: "GET", path: "/live/plays", operationId: "getLivePlays" },
  { method: "GET", path: "/metrics/wp", operationId: "getWinProbabilityData" },
  { method: "GET", path: "/metrics/wp/pregame", operationId: "getPregameWinProbabilities" },
  { method: "GET", path: "/play/stat/types", operationId: "getPlayStatTypes" },
  { method: "GET", path: "/play/stats", operationId: "getPlayStats" },
  { method: "GET", path: "/play/types", operationId: "getPlayTypes" },
  { method: "GET", path: "/player/portal", operationId: "getTransferPortal" },
  { method: "GET", path: "/player/returning", operationId: "getReturningProduction" },
  { method: "GET", path: "/player/search", operationId: "playerSearch" },
  { method: "GET", path: "/player/usage", operationId: "getPlayerUsage" },
  { method: "GET", path: "/plays", operationId: "getPlays" },
  { method: "GET", path: "/ppa/games", operationId: "getGamePPA" },
  { method: "GET", path: "/ppa/players/games", operationId: "getPlayerGamePPA" },
  { method: "GET", path: "/ppa/players/season", operationId: "getPlayerSeasonPPA" },
  { method: "GET", path: "/ppa/predicted", operationId: "getPredictedPoints" },
  { method: "GET", path: "/ppa/teams", operationId: "getTeamPPA" },
  { method: "GET", path: "/rankings", operationId: "getRankings" },
  { method: "GET", path: "/ratings/elo", operationId: "getEloRatings" },
  { method: "GET", path: "/ratings/sp", operationId: "getSPRatings" },
  { method: "GET", path: "/ratings/sp/conferences", operationId: "getConferenceSPRatings" },
  { method: "GET", path: "/ratings/srs", operationId: "getSRSRatings" },
  { method: "GET", path: "/records", operationId: "getTeamRecords" },
  { method: "GET", path: "/recruiting/groups", operationId: "getRecruitingGroups" },
  { method: "GET", path: "/recruiting/players", operationId: "getRecruitingPlayers" },
  { method: "GET", path: "/recruiting/teams", operationId: "getRecruitingTeams" },
  { method: "GET", path: "/roster", operationId: "getRoster" },
  { method: "GET", path: "/scoreboard", operationId: "getScoreboard" },
  { method: "GET", path: "/stats/categories", operationId: "getStatCategories" },
  { method: "GET", path: "/stats/game/advanced", operationId: "getAdvancedTeamGameStats" },
  { method: "GET", path: "/stats/player/season", operationId: "getPlayerSeasonStats" },
  { method: "GET", path: "/stats/season", operationId: "getTeamSeasonStats" },
  { method: "GET", path: "/stats/season/advanced", operationId: "getAdvancedTeamSeasonStats" },
  { method: "GET", path: "/talent", operationId: "getTalent" },
  { method: "GET", path: "/teams", operationId: "getTeams" },
  { method: "GET", path: "/teams/fbs", operationId: "getFbsTeams" },
  { method: "GET", path: "/teams/matchup", operationId: "getTeamMatchup" },
  { method: "GET", path: "/venues", operationId: "getVenues" },
];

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
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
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

const DEFAULT_BASE_URL = "https://api.collegefootballdata.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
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
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: QueryParams): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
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
  async call<T>(
    method: string,
    path: string,
    query?: QueryParams,
    options: RequestOptions = {}
  ): Promise<T> {
    return this.request<T>(method, path, query ?? {}, options);
  }

  /** `GET /calendar` — calendar of weeks by season. */
  getCalendar(params: { year: number }, options: RequestOptions = {}): Promise<Week[]> {
    return this.request<Week[]>("GET", "/calendar", { year: params.year }, options);
  }

  /** `GET /coaches` — coaching records and history. */
  getCoaches(
    params: {
      firstName?: string;
      lastName?: string;
      team?: string;
      year?: number;
      minYear?: number;
      maxYear?: number;
    } = {},
    options: RequestOptions = {}
  ): Promise<Coach[]> {
    return this.request<Coach[]>("GET", "/coaches", { ...params }, options);
  }

  /** `GET /conferences` — conference list. */
  getConferences(options: RequestOptions = {}): Promise<Conference[]> {
    return this.request<Conference[]>("GET", "/conferences", {}, options);
  }

  /** `GET /draft/picks` — list of NFL Draft picks. */
  getDraftPicks(
    params: { year?: number; nflTeam?: string; college?: string; conference?: string; position?: string } = {},
    options: RequestOptions = {}
  ): Promise<DraftPick[]> {
    return this.request<DraftPick[]>("GET", "/draft/picks", { ...params }, options);
  }

  /** `GET /draft/positions` — list of NFL positions. */
  getNFLPositions(options: RequestOptions = {}): Promise<DraftPosition[]> {
    return this.request<DraftPosition[]>("GET", "/draft/positions", {}, options);
  }

  /** `GET /draft/teams` — list of NFL teams. */
  getNFLTeams(options: RequestOptions = {}): Promise<DraftTeam[]> {
    return this.request<DraftTeam[]>("GET", "/draft/teams", {}, options);
  }

  /** `GET /drives` — drive data and results. */
  getDrives(
    params: {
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
    },
    options: RequestOptions = {}
  ): Promise<Drive[]> {
    return this.request<Drive[]>("GET", "/drives", { ...params }, options);
  }

  /** `GET /game/box/advanced` — advanced box score data. */
  getAdvancedBoxScore(params: { gameId: number }, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/game/box/advanced", { gameId: params.gameId }, options);
  }

  /** `GET /games` — games and results. */
  getGames(
    params: {
      year: number;
      week?: number;
      seasonType?: string;
      team?: string;
      home?: string;
      away?: string;
      conference?: string;
      division?: string;
      id?: number;
    },
    options: RequestOptions = {}
  ): Promise<Game[]> {
    return this.request<Game[]>("GET", "/games", { ...params }, options);
  }

  /** `GET /games/media` — game media information and schedules. */
  getGameMedia(
    params: {
      year: number;
      week?: number;
      seasonType?: string;
      team?: string;
      conference?: string;
      mediaType?: string;
      classification?: string;
    },
    options: RequestOptions = {}
  ): Promise<GameMedia[]> {
    return this.request<GameMedia[]>("GET", "/games/media", { ...params }, options);
  }

  /** `GET /games/players` — player stats broken down by game. */
  getPlayerGameStats(
    params: {
      year: number;
      week?: number;
      seasonType?: string;
      team?: string;
      conference?: string;
      category?: string;
      gameId?: number;
    },
    options: RequestOptions = {}
  ): Promise<JsonObject[]> {
    return this.request<JsonObject[]>("GET", "/games/players", { ...params }, options);
  }

  /** `GET /games/teams` — team stats broken down by game. */
  getTeamGameStats(
    params: {
      year: number;
      week?: number;
      seasonType?: string;
      team?: string;
      conference?: string;
      gameId?: number;
      classification?: string;
    },
    options: RequestOptions = {}
  ): Promise<JsonObject[]> {
    return this.request<JsonObject[]>("GET", "/games/teams", { ...params }, options);
  }

  /** `GET /games/weather` — weather information for the hour of kickoff. */
  getGameWeather(
    params: {
      gameId?: number;
      year?: number;
      week?: number;
      seasonType?: string;
      team?: string;
      conference?: string;
      classification?: string;
    } = {},
    options: RequestOptions = {}
  ): Promise<GameWeather[]> {
    return this.request<GameWeather[]>("GET", "/games/weather", { ...params }, options);
  }

  /** `GET /lines` — closing betting lines. */
  getLines(
    params: {
      gameId?: number;
      year?: number;
      week?: number;
      seasonType?: string;
      team?: string;
      home?: string;
      away?: string;
      conference?: string;
    } = {},
    options: RequestOptions = {}
  ): Promise<GameLines[]> {
    return this.request<GameLines[]>("GET", "/lines", { ...params }, options);
  }

  /** `GET /live/plays` — live metrics and play-by-play. */
  getLivePlays(params: { id: number }, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/live/plays", { id: params.id }, options);
  }

  /** `GET /metrics/wp` — win probability chart data. */
  getWinProbabilityData(params: { gameId: number }, options: RequestOptions = {}): Promise<PlayWP[]> {
    return this.request<PlayWP[]>("GET", "/metrics/wp", { gameId: params.gameId }, options);
  }

  /** `GET /metrics/wp/pregame` — pregame win probabilities. */
  getPregameWinProbabilities(
    params: { year?: number; week?: number; team?: string; seasonType?: string } = {},
    options: RequestOptions = {}
  ): Promise<PregameWP[]> {
    return this.request<PregameWP[]>("GET", "/metrics/wp/pregame", { ...params }, options);
  }

  /** `GET /play/stat/types` — types of player play stats. */
  getPlayStatTypes(options: RequestOptions = {}): Promise<PlayStatType[]> {
    return this.request<PlayStatType[]>("GET", "/play/stat/types", {}, options);
  }

  /** `GET /play/stats` — play stats by play. */
  getPlayStats(
    params: {
      year?: number;
      week?: number;
      team?: string;
      gameId?: number;
      athleteId?: number;
      statTypeId?: number;
      seasonType?: string;
      conference?: string;
    } = {},
    options: RequestOptions = {}
  ): Promise<PlayStat[]> {
    return this.request<PlayStat[]>("GET", "/play/stats", { ...params }, options);
  }

  /** `GET /play/types` — types of plays. */
  getPlayTypes(options: RequestOptions = {}): Promise<PlayType[]> {
    return this.request<PlayType[]>("GET", "/play/types", {}, options);
  }

  /** `GET /player/portal` — transfer portal by season. */
  getTransferPortal(params: { year: number }, options: RequestOptions = {}): Promise<PortalPlayer[]> {
    return this.request<PortalPlayer[]>("GET", "/player/portal", { year: params.year }, options);
  }

  /** `GET /player/returning` — returning production metrics. */
  getReturningProduction(
    params: { year?: number; team?: string; conference?: string } = {},
    options: RequestOptions = {}
  ): Promise<ReturningProduction[]> {
    return this.request<ReturningProduction[]>("GET", "/player/returning", { ...params }, options);
  }

  /** `GET /player/search` — search for player information. */
  playerSearch(
    params: { searchTerm: string; position?: string; team?: string; year?: number },
    options: RequestOptions = {}
  ): Promise<PlayerSearchResult[]> {
    return this.request<PlayerSearchResult[]>("GET", "/player/search", { ...params }, options);
  }

  /** `GET /player/usage` — player usage metrics by season. */
  getPlayerUsage(
    params: {
      year: number;
      team?: string;
      conference?: string;
      position?: string;
      playerId?: number;
      excludeGarbageTime?: boolean;
    },
    options: RequestOptions = {}
  ): Promise<PlayerUsage[]> {
    return this.request<PlayerUsage[]>("GET", "/player/usage", { ...params }, options);
  }

  /** `GET /plays` — play by play data. */
  getPlays(
    params: {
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
    },
    options: RequestOptions = {}
  ): Promise<Play[]> {
    return this.request<Play[]>("GET", "/plays", { ...params }, options);
  }

  /** `GET /ppa/games` — team PPA by game. */
  getGamePPA(
    params: {
      year: number;
      week?: number;
      team?: string;
      conference?: string;
      excludeGarbageTime?: boolean;
      seasonType?: string;
    },
    options: RequestOptions = {}
  ): Promise<GamePPA[]> {
    return this.request<GamePPA[]>("GET", "/ppa/games", { ...params }, options);
  }

  /** `GET /ppa/players/games` — player PPA by game. */
  getPlayerGamePPA(
    params: {
      year?: number;
      week?: number;
      team?: string;
      position?: string;
      playerId?: number;
      threshold?: string;
      excludeGarbageTime?: boolean;
      seasonType?: string;
    } = {},
    options: RequestOptions = {}
  ): Promise<PlayerGamePPA[]> {
    return this.request<PlayerGamePPA[]>("GET", "/ppa/players/games", { ...params }, options);
  }

  /** `GET /ppa/players/season` — player PPA by season. */
  getPlayerSeasonPPA(
    params: {
      year?: number;
      team?: string;
      conference?: string;
      position?: string;
      playerId?: number;
      threshold?: string;
      excludeGarbageTime?: boolean;
    } = {},
    options: RequestOptions = {}
  ): Promise<PlayerSeasonPPA[]> {
    return this.request<PlayerSeasonPPA[]>("GET", "/ppa/players/season", { ...params }, options);
  }

  /** `GET /ppa/predicted` — predicted points. */
  getPredictedPoints(
    params: { down: number; distance: number },
    options: RequestOptions = {}
  ): Promise<PredictedPoints[]> {
    return this.request<PredictedPoints[]>(
      "GET",
      "/ppa/predicted",
      { down: params.down, distance: params.distance },
      options
    );
  }

  /** `GET /ppa/teams` — team PPA data. */
  getTeamPPA(
    params: { year?: number; team?: string; conference?: string; excludeGarbageTime?: boolean } = {},
    options: RequestOptions = {}
  ): Promise<TeamPPA[]> {
    return this.request<TeamPPA[]>("GET", "/ppa/teams", { ...params }, options);
  }

  /** `GET /rankings` — historical polls and rankings. */
  getRankings(
    params: { year: number; week?: number; seasonType?: string },
    options: RequestOptions = {}
  ): Promise<RankingWeek[]> {
    return this.request<RankingWeek[]>("GET", "/rankings", { ...params }, options);
  }

  /** `GET /ratings/elo` — historical Elo ratings. */
  getEloRatings(
    params: { year?: number; week?: number; team?: string; conference?: string } = {},
    options: RequestOptions = {}
  ): Promise<TeamEloRating[]> {
    return this.request<TeamEloRating[]>("GET", "/ratings/elo", { ...params }, options);
  }

  /** `GET /ratings/sp` — historical SP+ ratings. */
  getSPRatings(params: { year?: number; team?: string } = {}, options: RequestOptions = {}): Promise<TeamSPRating[]> {
    return this.request<TeamSPRating[]>("GET", "/ratings/sp", { ...params }, options);
  }

  /** `GET /ratings/sp/conferences` — SP+ ratings by conference. */
  getConferenceSPRatings(
    params: { year?: number; conference?: string } = {},
    options: RequestOptions = {}
  ): Promise<ConferenceSPRating[]> {
    return this.request<ConferenceSPRating[]>("GET", "/ratings/sp/conferences", { ...params }, options);
  }

  /** `GET /ratings/srs` — historical SRS ratings. */
  getSRSRatings(
    params: { year?: number; team?: string; conference?: string } = {},
    options: RequestOptions = {}
  ): Promise<TeamSRSRating[]> {
    return this.request<TeamSRSRating[]>("GET", "/ratings/srs", { ...params }, options);
  }

  /** `GET /records` — team records. */
  getTeamRecords(
    params: { year?: number; team?: string; conference?: string } = {},
    options: RequestOptions = {}
  ): Promise<TeamRecord[]> {
    return this.request<TeamRecord[]>("GET", "/records", { ...params }, options);
  }

  /** `GET /recruiting/groups` — recruit position group ratings. */
  getRecruitingGroups(
    params: { startYear?: number; endYear?: number; team?: string; conference?: string } = {},
    options: RequestOptions = {}
  ): Promise<PositionGroupRecruitingRating[]> {
    return this.request<PositionGroupRecruitingRating[]>("GET", "/recruiting/groups", { ...params }, options);
  }

  /** `GET /recruiting/players` — player recruiting ratings and rankings. */
  getRecruitingPlayers(
    params: { year?: number; classification?: string; position?: string; state?: string; team?: string } = {},
    options: RequestOptions = {}
  ): Promise<Recruit[]> {
    return this.request<Recruit[]>("GET", "/recruiting/players", { ...params }, options);
  }

  /** `GET /recruiting/teams` — team recruiting rankings. */
  getRecruitingTeams(
    params: { year?: number; team?: string } = {},
    options: RequestOptions = {}
  ): Promise<TeamRecruitingRank[]> {
    return this.request<TeamRecruitingRank[]>("GET", "/recruiting/teams", { ...params }, options);
  }

  /** `GET /roster` — team rosters. */
  getRoster(params: { team?: string; year?: number } = {}, options: RequestOptions = {}): Promise<Player[]> {
    return this.request<Player[]>("GET", "/roster", { ...params }, options);
  }

  /** `GET /scoreboard` — live game results. */
  getScoreboard(
    params: { classification?: string; conference?: string } = {},
    options: RequestOptions = {}
  ): Promise<JsonObject[]> {
    return this.request<JsonObject[]>("GET", "/scoreboard", { ...params }, options);
  }

  /** `GET /stats/categories` — team stat categories. */
  getStatCategories(options: RequestOptions = {}): Promise<string[]> {
    return this.request<string[]>("GET", "/stats/categories", {}, options);
  }

  /** `GET /stats/game/advanced` — advanced team metrics by game. */
  getAdvancedTeamGameStats(
    params: {
      year?: number;
      week?: number;
      team?: string;
      opponent?: string;
      excludeGarbageTime?: boolean;
      seasonType?: string;
    } = {},
    options: RequestOptions = {}
  ): Promise<JsonObject[]> {
    return this.request<JsonObject[]>("GET", "/stats/game/advanced", { ...params }, options);
  }

  /** `GET /stats/player/season` — player stats by season. */
  getPlayerSeasonStats(
    params: {
      year: number;
      team?: string;
      conference?: string;
      startWeek?: number;
      endWeek?: number;
      seasonType?: string;
      category?: string;
    },
    options: RequestOptions = {}
  ): Promise<PlayerSeasonStat[]> {
    return this.request<PlayerSeasonStat[]>("GET", "/stats/player/season", { ...params }, options);
  }

  /** `GET /stats/season` — team statistics by season. */
  getTeamSeasonStats(
    params: { year?: number; team?: string; conference?: string; startWeek?: number; endWeek?: number } = {},
    options: RequestOptions = {}
  ): Promise<TeamSeasonStat[]> {
    return this.request<TeamSeasonStat[]>("GET", "/stats/season", { ...params }, options);
  }

  /** `GET /stats/season/advanced` — advanced team metrics by season. */
  getAdvancedTeamSeasonStats(
    params: { year?: number; team?: string; excludeGarbageTime?: boolean; startWeek?: number; endWeek?: number } = {},
    options: RequestOptions = {}
  ): Promise<JsonObject[]> {
    return this.request<JsonObject[]>("GET", "/stats/season/advanced", { ...params }, options);
  }

  /** `GET /talent` — team talent composite rankings. */
  getTalent(params: { year?: number } = {}, options: RequestOptions = {}): Promise<TeamTalent[]> {
    return this.request<TeamTalent[]>("GET", "/talent", { ...params }, options);
  }

  /** `GET /teams` — team information. */
  getTeams(params: { conference?: string } = {}, options: RequestOptions = {}): Promise<Team[]> {
    return this.request<Team[]>("GET", "/teams", { ...params }, options);
  }

  /** `GET /teams/fbs` — FBS team list. */
  getFbsTeams(params: { year?: number } = {}, options: RequestOptions = {}): Promise<Team[]> {
    return this.request<Team[]>("GET", "/teams/fbs", { ...params }, options);
  }

  /** `GET /teams/matchup` — team matchup history. */
  getTeamMatchup(
    params: { team1: string; team2: string; minYear?: number; maxYear?: number },
    options: RequestOptions = {}
  ): Promise<TeamMatchup> {
    return this.request<TeamMatchup>("GET", "/teams/matchup", { ...params }, options);
  }

  /** `GET /venues` — arena and venue information. */
  getVenues(options: RequestOptions = {}): Promise<Venue[]> {
    return this.request<Venue[]>("GET", "/venues", {}, options);
  }

  private async request<T>(
    method: string,
    path: string,
    query: QueryParams,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.apiKey !== undefined && this.apiKey.length > 0) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${this.apiKey}`));
        }

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
