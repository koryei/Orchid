/**
 * Zero-dependency TypeScript SDK for the SportsData.io NHL v3 Scores API
 * (`apisguru-apis-sportsdata.io-nhl-v3-scores-1.0-openapi`).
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
  { method: "GET", path: "/{format}/AllTeams", operationId: "TeamsAll" },
  { method: "GET", path: "/{format}/AreAnyGamesInProgress", operationId: "AreGamesInProgress" },
  { method: "GET", path: "/{format}/CurrentSeason", operationId: "CurrentSeason" },
  { method: "GET", path: "/{format}/FreeAgents", operationId: "PlayerDetailsByFreeAgent" },
  { method: "GET", path: "/{format}/Games/{season}", operationId: "Schedules" },
  { method: "GET", path: "/{format}/GamesByDate/{date}", operationId: "GamesByDate" },
  { method: "GET", path: "/{format}/News", operationId: "News" },
  { method: "GET", path: "/{format}/NewsByDate/{date}", operationId: "NewsByDate" },
  { method: "GET", path: "/{format}/NewsByPlayerID/{playerid}", operationId: "NewsByPlayer" },
  { method: "GET", path: "/{format}/Player/{playerid}", operationId: "PlayerDetailsByPlayer" },
  { method: "GET", path: "/{format}/Players", operationId: "PlayerDetailsByActive" },
  { method: "GET", path: "/{format}/Players/{team}", operationId: "PlayersByTeam" },
  { method: "GET", path: "/{format}/PlayersBasic/{team}", operationId: "PlayersByTeamBasic" },
  { method: "GET", path: "/{format}/SchedulesBasic/{season}", operationId: "SchedulesBasic" },
  { method: "GET", path: "/{format}/ScoresBasic/{date}", operationId: "GamesByDateBasic" },
  { method: "GET", path: "/{format}/Stadiums", operationId: "Stadiums" },
  { method: "GET", path: "/{format}/Standings/{season}", operationId: "Standings" },
  { method: "GET", path: "/{format}/TeamGameStatsByDate/{date}", operationId: "TeamGameStatsByDate" },
  {
    method: "GET",
    path: "/{format}/TeamGameStatsBySeason/{season}/{teamid}/{numberofgames}",
    operationId: "TeamGameLogsBySeason",
  },
  { method: "GET", path: "/{format}/TeamSeasonStats/{season}", operationId: "TeamSeasonStats" },
  { method: "GET", path: "/{format}/teams", operationId: "TeamsActive" },
];

/** Response encoding accepted by the path `format` segment. */
export type Format = "JSON" | "XML";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Subscription key sent as `Ocp-Apim-Subscription-Key` (or the `key` query parameter). */
  apiKey?: string;
  /** How the subscription key is transmitted (default `header`). */
  authMode?: "header" | "query";
  /** Default response format for the path `format` segment (default `JSON`). */
  format?: Format;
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

/** Team record returned by the team endpoints. */
export interface Team {
  TeamID: number;
  GlobalTeamID: number;
  Active: boolean;
  City?: string | null;
  Name?: string | null;
  Key?: string | null;
  Conference?: string | null;
  Division?: string | null;
  StadiumID?: number | null;
  PrimaryColor?: string | null;
  SecondaryColor?: string | null;
  TertiaryColor?: string | null;
  QuaternaryColor?: string | null;
  WikipediaLogoUrl?: string | null;
  WikipediaWordMarkUrl?: string | null;
}

/** Player record returned by the player endpoints. */
export interface Player {
  PlayerID: number;
  FirstName?: string | null;
  LastName?: string | null;
  Position?: string | null;
  Status?: string | null;
  Team?: string | null;
  TeamID?: number | null;
  GlobalTeamID?: number | null;
  Jersey?: number | null;
  Height?: number | null;
  Weight?: number | null;
  BirthCity?: string | null;
  BirthState?: string | null;
  BirthDate?: string | null;
  Shoots?: string | null;
  Catches?: string | null;
  PhotoUrl?: string | null;
  InjuryStatus?: string | null;
  InjuryBodyPart?: string | null;
  InjuryNotes?: string | null;
  DepthChartPosition?: string | null;
  DraftKingsPlayerID?: number | null;
  FanDuelPlayerID?: number | null;
  YahooPlayerID?: number | null;
}

/** Trimmed player record returned by the basic player endpoint. */
export interface PlayerBasic {
  PlayerID: number;
  FirstName?: string | null;
  LastName?: string | null;
  Position?: string | null;
  Status?: string | null;
  Team?: string | null;
  TeamID?: number | null;
  GlobalTeamID?: number | null;
  Jersey?: number | null;
  Height?: number | null;
  Weight?: number | null;
  BirthCity?: string | null;
  BirthState?: string | null;
  BirthDate?: string | null;
}

/** Box score entry for one period of a game. */
export interface Period {
  GameID: number;
  PeriodID: number;
  Name?: string | null;
  AwayScore?: number | null;
  HomeScore?: number | null;
  Penalties?: readonly Penalty[] | null;
  ScoringPlays?: readonly ScoringPlay[] | null;
}

/** Penalty minutes assessed during a period. */
export interface Penalty {
  PenaltyID: number;
  PeriodID: number;
  Description?: string | null;
  PenaltyMinutes?: number | null;
  PenalizedPlayerID?: number | null;
  PenalizedTeamID?: number | null;
  DrawnByPlayerID?: number | null;
  DrawnByTeamID?: number | null;
  IsBenchPenalty?: boolean | null;
  Sequence?: number | null;
  TimeRemainingMinutes?: number | null;
  TimeRemainingSeconds?: number | null;
}

/** Goal scored during a period. */
export interface ScoringPlay {
  ScoringPlayID: number;
  PeriodID: number;
  ScoredByPlayerID?: number | null;
  ScoredByTeamID?: number | null;
  AssistedByPlayerID1?: number | null;
  AssistedByPlayerID2?: number | null;
  AwayTeamScore?: number | null;
  HomeTeamScore?: number | null;
  PowerPlay?: boolean | null;
  ShortHanded?: boolean | null;
  EmptyNet?: boolean | null;
  Sequence?: number | null;
  TimeRemainingMinutes?: number | null;
  TimeRemainingSeconds?: number | null;
}

/** Playoff series state attached to a game or schedule row. */
export interface Series {
  GameNumber: number;
  HomeTeamWins: number;
  AwayTeamWins: number;
  MaxLength: number;
}

/** Full game record. */
export interface Game {
  GameID: number;
  Season: number;
  SeasonType: number;
  GlobalGameID: number;
  HomeTeamID: number;
  AwayTeamID: number;
  GlobalHomeTeamID: number;
  GlobalAwayTeamID: number;
  HomeTeam?: string | null;
  AwayTeam?: string | null;
  HomeTeamScore?: number | null;
  AwayTeamScore?: number | null;
  DateTime?: string | null;
  DateTimeUTC?: string | null;
  GameEndDateTime?: string | null;
  Status?: string | null;
  Period?: string | null;
  Attendance?: number | null;
  StadiumID?: number | null;
  Channel?: string | null;
  NeutralVenue?: boolean | null;
  IsClosed?: boolean | null;
  OverUnder?: number | null;
  PointSpread?: number | null;
  TimeRemainingMinutes?: number | null;
  TimeRemainingSeconds?: number | null;
  Periods?: readonly Period[] | null;
  SeriesInfo?: Series | null;
}

/** Lightweight schedule row. */
export interface ScheduleBasic {
  GameID: number;
  Season: number;
  SeasonType: number;
  GlobalGameID: number;
  HomeTeamID: number;
  AwayTeamID: number;
  GlobalHomeTeamID: number;
  GlobalAwayTeamID: number;
  HomeTeam?: string | null;
  AwayTeam?: string | null;
  HomeTeamScore?: number | null;
  AwayTeamScore?: number | null;
  DateTime?: string | null;
  DateTimeUTC?: string | null;
  Status?: string | null;
  StadiumID?: number | null;
  IsClosed?: boolean | null;
  NeutralVenue?: boolean | null;
  SeriesInfo?: Series | null;
}

/** Lightweight score row. */
export interface ScoreBasic {
  GameID: number;
  Season: number;
  SeasonType: number;
  HomeTeamID: number;
  AwayTeamID: number;
  HomeTeam?: string | null;
  AwayTeam?: string | null;
  HomeTeamScore?: number | null;
  AwayTeamScore?: number | null;
  DateTime?: string | null;
  Day?: string | null;
  Status?: string | null;
  StadiumID?: number | null;
  IsClosed?: boolean | null;
}

/** News article. */
export interface News {
  NewsID: number;
  Title?: string | null;
  Content?: string | null;
  Source?: string | null;
  Team?: string | null;
  TeamID?: number | null;
  PlayerID?: number | null;
  Url?: string | null;
  Updated?: string | null;
  TermsOfUse?: string | null;
}

/** Season descriptor. */
export interface Season {
  Season: number;
  StartYear: number;
  EndYear: number;
  Description?: string | null;
  ApiSeason?: string | null;
  SeasonType?: string | null;
  RegularSeasonStartDate?: string | null;
  PostSeasonStartDate?: string | null;
}

/** Stadium descriptor. */
export interface Stadium {
  StadiumID: number;
  Active: boolean;
  Name?: string | null;
  City?: string | null;
  State?: string | null;
  Country?: string | null;
  Zip?: string | null;
  Address?: string | null;
  Capacity?: number | null;
  GeoLat?: number | null;
  GeoLong?: number | null;
}

/** Standings row. */
export interface Standing {
  TeamID: number;
  Season: number;
  SeasonType: number;
  Name?: string | null;
  City?: string | null;
  Key?: string | null;
  Conference?: string | null;
  Division?: string | null;
  Wins?: number | null;
  Losses?: number | null;
  OvertimeLosses?: number | null;
  Percentage?: number | null;
  ConferenceRank?: number | null;
  DivisionRank?: number | null;
  GlobalTeamID?: number | null;
}

/** Per-team box score for a single game. */
export interface TeamGame {
  StatID: number;
  IsGameOver: boolean;
  TeamID?: number | null;
  OpponentID?: number | null;
  GlobalTeamID?: number | null;
  GlobalOpponentID?: number | null;
  GameID?: number | null;
  GlobalGameID?: number | null;
  Season?: number | null;
  SeasonType?: number | null;
  Name?: string | null;
  Opponent?: string | null;
  HomeOrAway?: string | null;
  Goals?: number | null;
  Assists?: number | null;
  ShotsOnGoal?: number | null;
  PenaltyMinutes?: number | null;
  PowerPlayGoals?: number | null;
  ShortHandedGoals?: number | null;
  FaceoffsWon?: number | null;
  FaceoffsLost?: number | null;
  Hits?: number | null;
  Blocks?: number | null;
  Giveaways?: number | null;
  Takeaways?: number | null;
  GoaltendingSaves?: number | null;
  GoaltendingShotsAgainst?: number | null;
}

/** Aggregated per-team season statistics. */
export interface TeamSeason extends TeamGame {
  OpponentStat?: Record<string, unknown> | null;
}

/** Parameter shared by every operation: the path `format` segment. */
export interface FormatParam {
  format?: Format;
}

/** Parameters for operations keyed by a season string. */
export interface SeasonParam extends FormatParam {
  season: string;
}

/** Parameters for operations keyed by a calendar date. */
export interface DateParam extends FormatParam {
  date: string;
}

/** Parameters for operations keyed by a player id. */
export interface PlayerIdParam extends FormatParam {
  playerid: string;
}

/** Parameters for operations keyed by a team abbreviation. */
export interface TeamParam extends FormatParam {
  team: string;
}

/** Parameters for the team game log operation. */
export interface TeamSeasonGamesParam extends SeasonParam {
  teamid: string;
  numberofgames: string;
}

const DEFAULT_BASE_URL = "https://azure-api.sportsdata.io/v3/nhl/scores";
const SUBSCRIPTION_HEADER = "Ocp-Apim-Subscription-Key";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const ABSOLUTE_URL = /^[a-zA-Z][a-zA-Z0-9+.-]*:/;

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

/** Substitute `{name}` placeholders with URI-encoded path values. */
export function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, name: string) => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(value);
  });
}

/**
 * Typed client for the SportsData.io NHL v3 Scores API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.SUBSCRIPTION_KEY });
 * const teams = await client.activeTeams();
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly format: Format;
  private readonly apiKey: string | undefined;
  private readonly authMode: "header" | "query";
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.format = options.format ?? "JSON";
    this.apiKey = options.apiKey;
    this.authMode = options.authMode ?? "header";
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    if (ABSOLUTE_URL.test(path) || path.startsWith("//")) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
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

  /** `GET /{format}/AllTeams` — every team, active or not. */
  teamsAll(params: FormatParam = {}, options: RequestOptions = {}): Promise<Team[]> {
    return this.get<Team[]>("/{format}/AllTeams", {}, params, options);
  }

  /** `GET /{format}/AreAnyGamesInProgress` — whether at least one game is live. */
  areGamesInProgress(params: FormatParam = {}, options: RequestOptions = {}): Promise<boolean> {
    return this.get<boolean>("/{format}/AreAnyGamesInProgress", {}, params, options);
  }

  /** `GET /{format}/CurrentSeason` — the season currently being played. */
  currentSeason(params: FormatParam = {}, options: RequestOptions = {}): Promise<Season> {
    return this.get<Season>("/{format}/CurrentSeason", {}, params, options);
  }

  /** `GET /{format}/FreeAgents` — player details for every free agent. */
  freeAgents(params: FormatParam = {}, options: RequestOptions = {}): Promise<Player[]> {
    return this.get<Player[]>("/{format}/FreeAgents", {}, params, options);
  }

  /** `GET /{format}/Games/{season}` — full schedule for a season. */
  schedules(params: SeasonParam, options: RequestOptions = {}): Promise<Game[]> {
    return this.get<Game[]>("/{format}/Games/{season}", { season: params.season }, params, options);
  }

  /** `GET /{format}/GamesByDate/{date}` — games played on a date. */
  gamesByDate(params: DateParam, options: RequestOptions = {}): Promise<Game[]> {
    return this.get<Game[]>("/{format}/GamesByDate/{date}", { date: params.date }, params, options);
  }

  /** `GET /{format}/News` — latest league news. */
  news(params: FormatParam = {}, options: RequestOptions = {}): Promise<News[]> {
    return this.get<News[]>("/{format}/News", {}, params, options);
  }

  /** `GET /{format}/NewsByDate/{date}` — news published on a date. */
  newsByDate(params: DateParam, options: RequestOptions = {}): Promise<News[]> {
    return this.get<News[]>("/{format}/NewsByDate/{date}", { date: params.date }, params, options);
  }

  /** `GET /{format}/NewsByPlayerID/{playerid}` — news mentioning a player. */
  newsByPlayer(params: PlayerIdParam, options: RequestOptions = {}): Promise<News[]> {
    return this.get<News[]>("/{format}/NewsByPlayerID/{playerid}", { playerid: params.playerid }, params, options);
  }

  /** `GET /{format}/Player/{playerid}` — one player by id. */
  playerDetails(params: PlayerIdParam, options: RequestOptions = {}): Promise<Player> {
    return this.get<Player>("/{format}/Player/{playerid}", { playerid: params.playerid }, params, options);
  }

  /** `GET /{format}/Players` — all active players. */
  activePlayers(params: FormatParam = {}, options: RequestOptions = {}): Promise<Player[]> {
    return this.get<Player[]>("/{format}/Players", {}, params, options);
  }

  /** `GET /{format}/Players/{team}` — players of one team. */
  playersByTeam(params: TeamParam, options: RequestOptions = {}): Promise<Player[]> {
    return this.get<Player[]>("/{format}/Players/{team}", { team: params.team }, params, options);
  }

  /** `GET /{format}/PlayersBasic/{team}` — trimmed player rows of one team. */
  playersByTeamBasic(params: TeamParam, options: RequestOptions = {}): Promise<PlayerBasic[]> {
    return this.get<PlayerBasic[]>("/{format}/PlayersBasic/{team}", { team: params.team }, params, options);
  }

  /** `GET /{format}/SchedulesBasic/{season}` — lightweight schedule rows. */
  schedulesBasic(params: SeasonParam, options: RequestOptions = {}): Promise<ScheduleBasic[]> {
    return this.get<ScheduleBasic[]>("/{format}/SchedulesBasic/{season}", { season: params.season }, params, options);
  }

  /** `GET /{format}/ScoresBasic/{date}` — lightweight score rows for a date. */
  scoresBasic(params: DateParam, options: RequestOptions = {}): Promise<ScoreBasic[]> {
    return this.get<ScoreBasic[]>("/{format}/ScoresBasic/{date}", { date: params.date }, params, options);
  }

  /** `GET /{format}/Stadiums` — every stadium. */
  stadiums(params: FormatParam = {}, options: RequestOptions = {}): Promise<Stadium[]> {
    return this.get<Stadium[]>("/{format}/Stadiums", {}, params, options);
  }

  /** `GET /{format}/Standings/{season}` — standings for a season. */
  standings(params: SeasonParam, options: RequestOptions = {}): Promise<Standing[]> {
    return this.get<Standing[]>("/{format}/Standings/{season}", { season: params.season }, params, options);
  }

  /** `GET /{format}/TeamGameStatsByDate/{date}` — per-team box scores for a date. */
  teamGameStatsByDate(params: DateParam, options: RequestOptions = {}): Promise<TeamGame[]> {
    return this.get<TeamGame[]>("/{format}/TeamGameStatsByDate/{date}", { date: params.date }, params, options);
  }

  /** `GET /{format}/TeamGameStatsBySeason/{season}/{teamid}/{numberofgames}` — team game log. */
  teamGameLogsBySeason(params: TeamSeasonGamesParam, options: RequestOptions = {}): Promise<TeamGame[]> {
    return this.get<TeamGame[]>(
      "/{format}/TeamGameStatsBySeason/{season}/{teamid}/{numberofgames}",
      { season: params.season, teamid: params.teamid, numberofgames: params.numberofgames },
      params,
      options
    );
  }

  /** `GET /{format}/TeamSeasonStats/{season}` — aggregated team season stats. */
  teamSeasonStats(params: SeasonParam, options: RequestOptions = {}): Promise<TeamSeason[]> {
    return this.get<TeamSeason[]>("/{format}/TeamSeasonStats/{season}", { season: params.season }, params, options);
  }

  /** `GET /{format}/teams` — active teams only. */
  activeTeams(params: FormatParam = {}, options: RequestOptions = {}): Promise<Team[]> {
    return this.get<Team[]>("/{format}/teams", {}, params, options);
  }

  private get<T>(
    template: string,
    pathParams: Record<string, string>,
    params: FormatParam,
    options: RequestOptions
  ): Promise<T> {
    const format = params.format ?? this.format;
    const path = fillPath(template, { ...pathParams, format });
    const query: Record<string, QueryValue> = this.authMode === "query" ? { key: this.apiKey } : {};
    return this.request<T>("GET", path, query, options);
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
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
        if (this.authMode === "header" && this.apiKey !== undefined) {
          headers.set(SUBSCRIPTION_HEADER, sanitizeHeaderValue(this.apiKey));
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
