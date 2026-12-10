/**
 * Zero-dependency TypeScript SDK for the CBB v3 Scores API
 * (`apisguru-apis-sportsdata.io-cbb-v3-scores-1.0-openapi`).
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
  { method: "GET", path: "/{format}/AreAnyGamesInProgress", operationId: "AreGamesInProgress" },
  { method: "GET", path: "/{format}/CurrentSeason", operationId: "CurrentSeason" },
  { method: "GET", path: "/{format}/Games/{season}", operationId: "Schedules" },
  { method: "GET", path: "/{format}/GamesByDate/{date}", operationId: "GamesByDate" },
  { method: "GET", path: "/{format}/InjuredPlayers", operationId: "InjuredPlayers" },
  { method: "GET", path: "/{format}/LeagueHierarchy", operationId: "LeagueHierarchy" },
  { method: "GET", path: "/{format}/Player/{playerid}", operationId: "PlayerDetailsByPlayer" },
  { method: "GET", path: "/{format}/Players", operationId: "PlayerDetailsByActive" },
  { method: "GET", path: "/{format}/Players/{team}", operationId: "PlayerDetailsByTeam" },
  { method: "GET", path: "/{format}/PlayersBasic/{team}", operationId: "PlayersByTeamBasic" },
  { method: "GET", path: "/{format}/SchedulesBasic/{season}", operationId: "SchedulesBasic" },
  { method: "GET", path: "/{format}/ScoresBasic/{date}", operationId: "GamesByDateBasic" },
  { method: "GET", path: "/{format}/Stadiums", operationId: "Stadiums" },
  { method: "GET", path: "/{format}/TeamGameStatsByDate/{date}", operationId: "TeamGameStatsByDate" },
  {
    method: "GET",
    path: "/{format}/TeamGameStatsBySeason/{season}/{teamid}/{numberofgames}",
    operationId: "TeamGameLogsBySeason",
  },
  { method: "GET", path: "/{format}/TeamSchedule/{season}/{team}", operationId: "TeamSchedule" },
  { method: "GET", path: "/{format}/TeamSeasonStats/{season}", operationId: "TeamSeasonStats" },
  { method: "GET", path: "/{format}/TeamsBasic", operationId: "TeamsBasic" },
  { method: "GET", path: "/{format}/Tournament/{season}", operationId: "TournamentHierarchy" },
  { method: "GET", path: "/{format}/teams", operationId: "Teams" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Response format accepted by the `{format}` path parameter. */
export type ResponseFormat = "json" | "xml";

/** Stadium venue attached to teams and games. */
export interface Stadium {
  Active: boolean;
  Address: string | null;
  Capacity: number | null;
  City: string | null;
  Country: string | null;
  GeoLat: number | null;
  GeoLong: number | null;
  Name: string | null;
  StadiumID: number;
  State: string | null;
  Zip: string | null;
}

/** A scoring period (half, quarter, overtime) of a game. */
export interface Period {
  AwayScore: number | null;
  GameID: number;
  HomeScore: number | null;
  Name: string | null;
  Number: number;
  PeriodID: number;
  Type: string | null;
}

/** College basketball season metadata. */
export interface Season {
  ApiSeason: string | null;
  Description: string | null;
  EndYear: number;
  PostSeasonStartDate: string | null;
  RegularSeasonStartDate: string | null;
  Season: number;
  StartYear: number;
}

/** Full game record with betting lines, bracket info and periods. */
export interface Game {
  Attendance: number | null;
  AwayPointSpreadPayout: number | null;
  AwayRotationNumber: number | null;
  AwayTeam: string | null;
  AwayTeamID: number | null;
  AwayTeamMoneyLine: number | null;
  AwayTeamPreviousGameID: number | null;
  AwayTeamPreviousGlobalGameID: number | null;
  AwayTeamScore: number | null;
  AwayTeamSeed: number | null;
  BottomTeamPreviousGameId: number | null;
  Bracket: string | null;
  Channel: string | null;
  DateTime: string | null;
  DateTimeUTC: string | null;
  Day: string | null;
  GameEndDateTime: string | null;
  GameID: number;
  GlobalAwayTeamID: number | null;
  GlobalGameID: number;
  GlobalHomeTeamID: number | null;
  HomePointSpreadPayout: number | null;
  HomeRotationNumber: number | null;
  HomeTeam: string | null;
  HomeTeamID: number | null;
  HomeTeamMoneyLine: number | null;
  HomeTeamPreviousGameID: number | null;
  HomeTeamPreviousGlobalGameID: number | null;
  HomeTeamScore: number | null;
  HomeTeamSeed: number | null;
  IsClosed: boolean;
  NeutralVenue: boolean | null;
  OverPayout: number | null;
  OverUnder: number | null;
  Period: string | null;
  Periods: Period[];
  PointSpread: number | null;
  Round: number | null;
  Season: number;
  SeasonType: number;
  Stadium: Stadium;
  Status: string | null;
  TimeRemainingMinutes: number | null;
  TimeRemainingSeconds: number | null;
  TopTeamPreviousGameId: number | null;
  TournamentDisplayOrder: number | null;
  TournamentDisplayOrderForHomeTeam: string | null;
  TournamentID: number | null;
  UnderPayout: number | null;
  Updated: string | null;
}

/** Player profile with injury details. */
export interface Player {
  BirthCity: string | null;
  BirthState: string | null;
  Class: string | null;
  FantasyAlarmPlayerID: number | null;
  FirstName: string | null;
  GlobalTeamID: number | null;
  Height: number | null;
  HighSchool: string | null;
  InjuryBodyPart: string | null;
  InjuryNotes: string | null;
  InjuryStartDate: string | null;
  InjuryStatus: string | null;
  Jersey: number | null;
  LastName: string | null;
  PlayerID: number;
  Position: string | null;
  RotoWirePlayerID: number | null;
  RotoworldPlayerID: number | null;
  SportRadarPlayerID: string | null;
  Team: string | null;
  TeamID: number | null;
  Weight: number | null;
}

/** Compact player profile. */
export interface PlayerBasic {
  BirthCity: string | null;
  BirthState: string | null;
  Class: string | null;
  FirstName: string | null;
  GlobalTeamID: number | null;
  Height: number | null;
  Jersey: number | null;
  LastName: string | null;
  PlayerID: number;
  Position: string | null;
  Team: string | null;
  TeamID: number | null;
  Weight: number | null;
}

/** Compact schedule entry. */
export interface ScheduleBasic {
  AwayTeam: string | null;
  AwayTeamID: number | null;
  AwayTeamScore: number | null;
  AwayTeamSeed: number | null;
  Bracket: string | null;
  DateTime: string | null;
  DateTimeUTC: string | null;
  Day: string | null;
  GameEndDateTime: string | null;
  GameID: number;
  GlobalGameID: number;
  HomeTeam: string | null;
  HomeTeamID: number | null;
  HomeTeamScore: number | null;
  HomeTeamSeed: number | null;
  IsClosed: boolean;
  NeutralVenue: boolean | null;
  Round: number | null;
  Season: number;
  SeasonType: number;
  Status: string | null;
  TournamentID: number | null;
  Updated: string | null;
}

/** Compact score entry. */
export interface ScoreBasic {
  AwayTeam: string | null;
  AwayTeamID: number | null;
  AwayTeamScore: number | null;
  AwayTeamSeed: number | null;
  Bracket: string | null;
  DateTime: string | null;
  DateTimeUTC: string | null;
  Day: string | null;
  GameEndDateTime: string | null;
  GameID: number;
  HomeTeam: string | null;
  HomeTeamID: number | null;
  HomeTeamScore: number | null;
  HomeTeamSeed: number | null;
  IsClosed: boolean;
  NeutralVenue: boolean | null;
  Round: number | null;
  Season: number;
  SeasonType: number;
  Status: string | null;
  TournamentID: number | null;
  Updated: string | null;
}

/** Full team record with standings and stadium. */
export interface Team {
  Active: boolean;
  ApRank: number | null;
  Conference: string | null;
  ConferenceID: number | null;
  ConferenceLosses: number | null;
  ConferenceWins: number | null;
  GlobalTeamID: number;
  Key: string | null;
  Losses: number | null;
  Name: string | null;
  School: string | null;
  ShortDisplayName: string | null;
  Stadium: Stadium;
  TeamID: number;
  TeamLogoUrl: string | null;
  Wins: number | null;
}

/** Compact team record. */
export interface TeamBasic {
  Active: boolean;
  Conference: string | null;
  ConferenceID: number | null;
  GlobalTeamID: number;
  Key: string | null;
  Name: string | null;
  School: string | null;
  ShortDisplayName: string | null;
  Stadium: Stadium;
  TeamID: number;
  TeamLogoUrl: string | null;
}

/** Per-game team statistics. */
export interface TeamGame {
  Assists: number | null;
  AssistsPercentage: number | null;
  BlockedShots: number | null;
  BlocksPercentage: number | null;
  ConferenceLosses: number | null;
  ConferenceWins: number | null;
  DateTime: string | null;
  Day: string | null;
  DefensiveRebounds: number | null;
  DefensiveReboundsPercentage: number | null;
  EffectiveFieldGoalsPercentage: number | null;
  FantasyPoints: number | null;
  FantasyPointsDraftKings: number | null;
  FantasyPointsFanDuel: number | null;
  FantasyPointsYahoo: number | null;
  FieldGoalsAttempted: number | null;
  FieldGoalsMade: number | null;
  FieldGoalsPercentage: number | null;
  FreeThrowsAttempted: number | null;
  FreeThrowsMade: number | null;
  FreeThrowsPercentage: number | null;
  GameID: number | null;
  Games: number | null;
  GlobalGameID: number | null;
  GlobalOpponentID: number | null;
  GlobalTeamID: number | null;
  HomeOrAway: string | null;
  IsGameOver: boolean;
  Losses: number | null;
  Minutes: number | null;
  Name: string | null;
  OffensiveRebounds: number | null;
  OffensiveReboundsPercentage: number | null;
  Opponent: string | null;
  OpponentID: number | null;
  PersonalFouls: number | null;
  PlayerEfficiencyRating: number | null;
  Points: number | null;
  Possessions: number | null;
  Rebounds: number | null;
  Season: number | null;
  SeasonType: number | null;
  StatID: number;
  Steals: number | null;
  StealsPercentage: number | null;
  Team: string | null;
  TeamID: number | null;
  ThreePointersAttempted: number | null;
  ThreePointersMade: number | null;
  ThreePointersPercentage: number | null;
  TotalReboundsPercentage: number | null;
  TrueShootingAttempts: number | null;
  TrueShootingPercentage: number | null;
  TurnOversPercentage: number | null;
  Turnovers: number | null;
  TwoPointersAttempted: number | null;
  TwoPointersMade: number | null;
  TwoPointersPercentage: number | null;
  Updated: string | null;
  UsageRatePercentage: number | null;
  Wins: number | null;
}

/** Aggregate team statistics for a season. */
export interface TeamSeason {
  Assists: number | null;
  AssistsPercentage: number | null;
  BlockedShots: number | null;
  BlocksPercentage: number | null;
  ConferenceLosses: number | null;
  ConferenceWins: number | null;
  DefensiveRebounds: number | null;
  DefensiveReboundsPercentage: number | null;
  EffectiveFieldGoalsPercentage: number | null;
  FantasyPoints: number | null;
  FantasyPointsDraftKings: number | null;
  FantasyPointsFanDuel: number | null;
  FantasyPointsYahoo: number | null;
  FieldGoalsAttempted: number | null;
  FieldGoalsMade: number | null;
  FieldGoalsPercentage: number | null;
  FreeThrowsAttempted: number | null;
  FreeThrowsMade: number | null;
  FreeThrowsPercentage: number | null;
  Games: number | null;
  GlobalTeamID: number | null;
  Losses: number | null;
  Minutes: number | null;
  Name: string | null;
  OffensiveRebounds: number | null;
  OffensiveReboundsPercentage: number | null;
  PersonalFouls: number | null;
  PlayerEfficiencyRating: number | null;
  Points: number | null;
  Possessions: number | null;
  Rebounds: number | null;
  Season: number | null;
  SeasonType: number | null;
  StatID: number;
  Steals: number | null;
  StealsPercentage: number | null;
  Team: string | null;
  TeamID: number | null;
  ThreePointersAttempted: number | null;
  ThreePointersMade: number | null;
  ThreePointersPercentage: number | null;
  TotalReboundsPercentage: number | null;
  TrueShootingAttempts: number | null;
  TrueShootingPercentage: number | null;
  TurnOversPercentage: number | null;
  Turnovers: number | null;
  TwoPointersAttempted: number | null;
  TwoPointersMade: number | null;
  TwoPointersPercentage: number | null;
  Updated: string | null;
  UsageRatePercentage: number | null;
  Wins: number | null;
}

/** Conference grouping used by the league hierarchy. */
export interface Conference {
  ConferenceID: number;
  Name: string | null;
  Teams: Team[];
}

/** Tournament bracket with its games. */
export interface Tournament {
  Games: Game[];
  LeftBottomBracketConference: string | null;
  LeftTopBracketConference: string | null;
  Location: string | null;
  Name: string | null;
  RightBottomBracketConference: string | null;
  RightTopBracketConference: string | null;
  Season: number;
  TournamentID: number;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the HTTPS server of the OpenAPI document. */
  baseUrl?: string;
  /** Subscription key for the API. */
  apiKey?: string;
  /** Send the key as `Ocp-Apim-Subscription-Key` header (default) or `key` query parameter. */
  authMode?: "header" | "query";
  /** Response format used for the `{format}` path parameter (default `json`). */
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
  format?: ResponseFormat;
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

const DEFAULT_BASE_URL = "https://azure-api.sportsdata.io/v3/cbb/scores";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodePathParam(value: string): string {
  const raw = String(value);
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || raw.length === 0) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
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
 * Typed client for the CBB v3 Scores API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.SPORTSDATA_KEY });
 * const teams = await client.teams();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly authMode: "header" | "query";
  private readonly format: ResponseFormat;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.authMode = options.authMode ?? "header";
    this.format = options.format ?? "json";
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, string> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match: string, key: string) => {
      const value = pathParams[key];
      if (value === undefined || value === "") {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return encodePathParam(value);
    });
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /{format}/AreAnyGamesInProgress` — whether any game is currently being played. */
  async areGamesInProgress(options: RequestOptions = {}): Promise<boolean> {
    return this.request<boolean>("GET", "/{format}/AreAnyGamesInProgress", {}, {}, options);
  }

  /** `GET /{format}/CurrentSeason` — the season currently being played. */
  async currentSeason(options: RequestOptions = {}): Promise<Season> {
    return this.request<Season>("GET", "/{format}/CurrentSeason", {}, {}, options);
  }

  /** `GET /{format}/Games/{season}` — every game of a season. */
  async schedules(params: { season: string }, options: RequestOptions = {}): Promise<Game[]> {
    return this.request<Game[]>("GET", "/{format}/Games/{season}", { season: params.season }, {}, options);
  }

  /** `GET /{format}/GamesByDate/{date}` — games played on a given date. */
  async gamesByDate(params: { date: string }, options: RequestOptions = {}): Promise<Game[]> {
    return this.request<Game[]>("GET", "/{format}/GamesByDate/{date}", { date: params.date }, {}, options);
  }

  /** `GET /{format}/InjuredPlayers` — currently injured players with injury details. */
  async injuredPlayers(options: RequestOptions = {}): Promise<Player[]> {
    return this.request<Player[]>("GET", "/{format}/InjuredPlayers", {}, {}, options);
  }

  /** `GET /{format}/LeagueHierarchy` — conferences with their teams. */
  async leagueHierarchy(options: RequestOptions = {}): Promise<Conference[]> {
    return this.request<Conference[]>("GET", "/{format}/LeagueHierarchy", {}, {}, options);
  }

  /** `GET /{format}/Player/{playerid}` — a single player by FantasyData player id. */
  async playerDetailsByPlayer(params: { playerid: string }, options: RequestOptions = {}): Promise<Player> {
    return this.request<Player>("GET", "/{format}/Player/{playerid}", { playerid: params.playerid }, {}, options);
  }

  /** `GET /{format}/Players` — every active player. */
  async playerDetailsByActive(options: RequestOptions = {}): Promise<Player[]> {
    return this.request<Player[]>("GET", "/{format}/Players", {}, {}, options);
  }

  /** `GET /{format}/Players/{team}` — players of one team. */
  async playerDetailsByTeam(params: { team: string }, options: RequestOptions = {}): Promise<Player[]> {
    return this.request<Player[]>("GET", "/{format}/Players/{team}", { team: params.team }, {}, options);
  }

  /** `GET /{format}/PlayersBasic/{team}` — compact player records of one team. */
  async playersByTeamBasic(params: { team: string }, options: RequestOptions = {}): Promise<PlayerBasic[]> {
    return this.request<PlayerBasic[]>("GET", "/{format}/PlayersBasic/{team}", { team: params.team }, {}, options);
  }

  /** `GET /{format}/SchedulesBasic/{season}` — compact schedule of a season. */
  async schedulesBasic(params: { season: string }, options: RequestOptions = {}): Promise<ScheduleBasic[]> {
    return this.request<ScheduleBasic[]>(
      "GET",
      "/{format}/SchedulesBasic/{season}",
      { season: params.season },
      {},
      options
    );
  }

  /** `GET /{format}/ScoresBasic/{date}` — compact scores for a date. */
  async gamesByDateBasic(params: { date: string }, options: RequestOptions = {}): Promise<ScoreBasic[]> {
    return this.request<ScoreBasic[]>("GET", "/{format}/ScoresBasic/{date}", { date: params.date }, {}, options);
  }

  /** `GET /{format}/Stadiums` — every stadium. */
  async stadiums(options: RequestOptions = {}): Promise<Stadium[]> {
    return this.request<Stadium[]>("GET", "/{format}/Stadiums", {}, {}, options);
  }

  /** `GET /{format}/TeamGameStatsByDate/{date}` — team box scores for a date. */
  async teamGameStatsByDate(params: { date: string }, options: RequestOptions = {}): Promise<TeamGame[]> {
    return this.request<TeamGame[]>(
      "GET",
      "/{format}/TeamGameStatsByDate/{date}",
      { date: params.date },
      {},
      options
    );
  }

  /** `GET /{format}/TeamGameStatsBySeason/{season}/{teamid}/{numberofgames}` — game-by-game team log. */
  async teamGameLogsBySeason(
    params: { season: string; teamid: string; numberofgames: string },
    options: RequestOptions = {}
  ): Promise<TeamGame[]> {
    return this.request<TeamGame[]>(
      "GET",
      "/{format}/TeamGameStatsBySeason/{season}/{teamid}/{numberofgames}",
      { season: params.season, teamid: params.teamid, numberofgames: params.numberofgames },
      {},
      options
    );
  }

  /** `GET /{format}/TeamSchedule/{season}/{team}` — schedule of one team. */
  async teamSchedule(params: { season: string; team: string }, options: RequestOptions = {}): Promise<Game[]> {
    return this.request<Game[]>(
      "GET",
      "/{format}/TeamSchedule/{season}/{team}",
      { season: params.season, team: params.team },
      {},
      options
    );
  }

  /** `GET /{format}/TeamSeasonStats/{season}` — aggregate team statistics of a season. */
  async teamSeasonStats(params: { season: string }, options: RequestOptions = {}): Promise<TeamSeason[]> {
    return this.request<TeamSeason[]>(
      "GET",
      "/{format}/TeamSeasonStats/{season}",
      { season: params.season },
      {},
      options
    );
  }

  /** `GET /{format}/TeamsBasic` — compact team records. */
  async teamsBasic(options: RequestOptions = {}): Promise<TeamBasic[]> {
    return this.request<TeamBasic[]>("GET", "/{format}/TeamsBasic", {}, {}, options);
  }

  /** `GET /{format}/Tournament/{season}` — tournament bracket of a season. */
  async tournamentHierarchy(params: { season: string }, options: RequestOptions = {}): Promise<Tournament> {
    return this.request<Tournament>("GET", "/{format}/Tournament/{season}", { season: params.season }, {}, options);
  }

  /** `GET /{format}/teams` — every team. */
  async teams(options: RequestOptions = {}): Promise<Team[]> {
    return this.request<Team[]>("GET", "/{format}/teams", {}, {}, options);
  }

  private async request<T>(
    method: string,
    path: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<T> {
    const format = (options.format ?? this.format).toUpperCase();
    const queryParams: Record<string, QueryValue> = { ...query };
    if (this.apiKey && this.authMode === "query") {
      queryParams.key = this.apiKey;
    }
    const url = this.buildUrl(path, { format, ...pathParams }, queryParams);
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
        if (this.apiKey && this.authMode === "header") {
          headers.set("Ocp-Apim-Subscription-Key", sanitizeHeaderValue(this.apiKey));
        }
        headers.set("Accept", format === "XML" ? "application/xml" : "application/json");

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
