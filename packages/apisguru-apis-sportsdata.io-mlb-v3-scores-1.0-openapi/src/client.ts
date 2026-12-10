/**
 * Zero-dependency TypeScript SDK for the MLB v3 Scores API
 * (`apisguru-apis-sportsdata.io-mlb-v3-scores-1.0-openapi`).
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
  { method: "GET", path: "/{format}/FreeAgents", operationId: "PlayerDetailsByFreeAgents" },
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

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Serialised response formats accepted by the API. */
export type ResponseFormat = "JSON" | "XML";

/** Any JSON value returned by the API. */
export type JsonValue = string | number | boolean | null | JsonObject | readonly JsonValue[];

/** A JSON object returned by the API (model fields plus forward-compatible extras). */
export interface JsonObject {
  readonly [key: string]: JsonValue;
}

/** An inning line of a live box score. */
export interface Inning extends JsonObject {
  readonly InningID: number;
  readonly GameID: number;
  readonly InningNumber: number;
  readonly AwayTeamRuns: number | null;
  readonly HomeTeamRuns: number | null;
}

/** Best-of series metadata attached to games. */
export interface Series extends JsonObject {
  readonly GameNumber: number;
  readonly MaxLength: number;
  readonly AwayTeamWins: number;
  readonly HomeTeamWins: number;
}

/** A scheduled or completed game. */
export interface Game extends JsonObject {
  readonly GameID: number;
  readonly GlobalGameID: number;
  readonly Season: number;
  readonly SeasonType: number;
  readonly Status: string | null;
  readonly HomeTeam: string | null;
  readonly AwayTeam: string | null;
  readonly HomeTeamID: number;
  readonly AwayTeamID: number;
  readonly HomeTeamRuns: number | null;
  readonly AwayTeamRuns: number | null;
  readonly IsClosed: boolean;
  readonly DateTime: string | null;
  readonly Innings: readonly Inning[];
}

/** A news article. */
export interface News extends JsonObject {
  readonly NewsID: number;
  readonly Title: string | null;
  readonly Content: string | null;
  readonly Source: string | null;
  readonly Team: string | null;
  readonly PlayerID: number | null;
  readonly Updated: string | null;
}

/** Full player profile. */
export interface Player extends JsonObject {
  readonly PlayerID: number;
  readonly FirstName: string | null;
  readonly LastName: string | null;
  readonly Position: string | null;
  readonly Team: string | null;
  readonly TeamID: number | null;
  readonly Status: string | null;
  readonly Jersey: number | null;
}

/** Compact player profile. */
export interface PlayerBasic extends JsonObject {
  readonly PlayerID: number;
  readonly FirstName: string | null;
  readonly LastName: string | null;
  readonly Position: string | null;
  readonly Team: string | null;
  readonly TeamID: number | null;
}

/** Compact schedule entry. */
export interface ScheduleBasic extends JsonObject {
  readonly GameID: number;
  readonly Season: number;
  readonly Status: string | null;
  readonly HomeTeam: string | null;
  readonly AwayTeam: string | null;
  readonly DateTime: string | null;
  readonly IsClosed: boolean;
}

/** Compact score entry. */
export interface ScoreBasic extends JsonObject {
  readonly GameID: number;
  readonly GlobalGameID: number;
  readonly Season: number;
  readonly Status: string | null;
  readonly HomeTeam: string | null;
  readonly AwayTeam: string | null;
  readonly HomeTeamRuns: number | null;
  readonly AwayTeamRuns: number | null;
  readonly IsClosed: boolean;
}

/** Current season metadata. */
export interface Season extends JsonObject {
  readonly Season: number;
  readonly ApiSeason: string | null;
  readonly SeasonType: string | null;
  readonly RegularSeasonStartDate: string | null;
  readonly PostSeasonStartDate: string | null;
}

/** Stadium metadata. */
export interface Stadium extends JsonObject {
  readonly StadiumID: number;
  readonly Name: string | null;
  readonly City: string | null;
  readonly State: string | null;
  readonly Capacity: number | null;
  readonly Active: boolean;
}

/** A standings row. */
export interface Standing extends JsonObject {
  readonly TeamID: number;
  readonly Key: string | null;
  readonly Name: string | null;
  readonly Season: number;
  readonly Wins: number | null;
  readonly Losses: number | null;
  readonly Percentage: number | null;
  readonly DivisionRank: number | null;
}

/** A team. */
export interface Team extends JsonObject {
  readonly TeamID: number;
  readonly GlobalTeamID: number;
  readonly Key: string | null;
  readonly Name: string | null;
  readonly City: string | null;
  readonly League: string | null;
  readonly Division: string | null;
  readonly Active: boolean;
}

/** Per-game team statistics. */
export interface TeamGame extends JsonObject {
  readonly StatID: number;
  readonly GameID: number | null;
  readonly TeamID: number | null;
  readonly Name: string | null;
  readonly Season: number | null;
  readonly Runs: number | null;
  readonly Hits: number | null;
  readonly Errors: number | null;
  readonly IsGameOver: boolean;
}

/** Aggregate team season statistics. */
export interface TeamSeason extends JsonObject {
  readonly StatID: number;
  readonly TeamID: number | null;
  readonly Name: string | null;
  readonly Season: number | null;
  readonly Games: number | null;
  readonly Wins: number | null;
  readonly Losses: number | null;
  readonly BattingAverage: number | null;
  readonly EarnedRunAverage: number | null;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Subscription key sent as the `Ocp-Apim-Subscription-Key` header. */
  subscriptionKey?: string;
  /** API key sent as the `key` query parameter. */
  apiKey?: string;
  /** Response format segment, defaults to `JSON`. */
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

const DEFAULT_BASE_URL = "https://azure-api.sportsdata.io/v3/mlb/scores";
const SUBSCRIPTION_HEADER = "Ocp-Apim-Subscription-Key";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function pathSegment(name: string, value: string): string {
  if (value.length === 0) {
    throw new Error(`Missing path parameter: ${name}`);
  }
  if (value === "." || value === ".." || /[/\\]/.test(value)) {
    throw new Error(`Invalid path parameter: ${name}`);
  }
  return encodeURIComponent(value);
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
 * Typed client for the MLB v3 Scores API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionKey: process.env.SPORTSDATA_KEY });
 * const teams = await client.getTeamsActive();
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly format: ResponseFormat;
  private readonly subscriptionKey: string | undefined;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.format = options.format ?? "JSON";
    this.subscriptionKey = options.subscriptionKey;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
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

  /** Teams (All) — `GET /{format}/AllTeams`. */
  async getTeamsAll(options: RequestOptions = {}): Promise<Team[]> {
    return this.get<Team[]>(this.fmt("AllTeams"), options);
  }

  /** Are Games In Progress — `GET /{format}/AreAnyGamesInProgress`. */
  async areGamesInProgress(options: RequestOptions = {}): Promise<boolean> {
    return this.get<boolean>(this.fmt("AreAnyGamesInProgress"), options);
  }

  /** Current Season — `GET /{format}/CurrentSeason`. */
  async getCurrentSeason(options: RequestOptions = {}): Promise<Season> {
    return this.get<Season>(this.fmt("CurrentSeason"), options);
  }

  /** Player Details by Free Agents — `GET /{format}/FreeAgents`. */
  async getFreeAgents(options: RequestOptions = {}): Promise<Player[]> {
    return this.get<Player[]>(this.fmt("FreeAgents"), options);
  }

  /** Schedules — `GET /{format}/Games/{season}`. */
  async getSchedules(season: string, options: RequestOptions = {}): Promise<Game[]> {
    return this.get<Game[]>(`${this.fmt("Games")}/${pathSegment("season", season)}`, options);
  }

  /** Games by Date — `GET /{format}/GamesByDate/{date}`. */
  async getGamesByDate(date: string, options: RequestOptions = {}): Promise<Game[]> {
    return this.get<Game[]>(`${this.fmt("GamesByDate")}/${pathSegment("date", date)}`, options);
  }

  /** News — `GET /{format}/News`. */
  async getNews(options: RequestOptions = {}): Promise<News[]> {
    return this.get<News[]>(this.fmt("News"), options);
  }

  /** News by Date — `GET /{format}/NewsByDate/{date}`. */
  async getNewsByDate(date: string, options: RequestOptions = {}): Promise<News[]> {
    return this.get<News[]>(`${this.fmt("NewsByDate")}/${pathSegment("date", date)}`, options);
  }

  /** News by Player — `GET /{format}/NewsByPlayerID/{playerid}`. */
  async getNewsByPlayer(playerId: string, options: RequestOptions = {}): Promise<News[]> {
    return this.get<News[]>(`${this.fmt("NewsByPlayerID")}/${pathSegment("playerid", playerId)}`, options);
  }

  /** Player Details by Player — `GET /{format}/Player/{playerid}`. */
  async getPlayer(playerId: string, options: RequestOptions = {}): Promise<Player> {
    return this.get<Player>(`${this.fmt("Player")}/${pathSegment("playerid", playerId)}`, options);
  }

  /** Player Details by Active — `GET /{format}/Players`. */
  async getPlayers(options: RequestOptions = {}): Promise<Player[]> {
    return this.get<Player[]>(this.fmt("Players"), options);
  }

  /** Players by Team — `GET /{format}/Players/{team}`. */
  async getPlayersByTeam(team: string, options: RequestOptions = {}): Promise<Player[]> {
    return this.get<Player[]>(`${this.fmt("Players")}/${pathSegment("team", team)}`, options);
  }

  /** Players by Team (Basic) — `GET /{format}/PlayersBasic/{team}`. */
  async getPlayersByTeamBasic(team: string, options: RequestOptions = {}): Promise<PlayerBasic[]> {
    return this.get<PlayerBasic[]>(`${this.fmt("PlayersBasic")}/${pathSegment("team", team)}`, options);
  }

  /** Schedules (Basic) — `GET /{format}/SchedulesBasic/{season}`. */
  async getSchedulesBasic(season: string, options: RequestOptions = {}): Promise<ScheduleBasic[]> {
    return this.get<ScheduleBasic[]>(`${this.fmt("SchedulesBasic")}/${pathSegment("season", season)}`, options);
  }

  /** Games by Date (Basic) — `GET /{format}/ScoresBasic/{date}`. */
  async getScoresBasic(date: string, options: RequestOptions = {}): Promise<ScoreBasic[]> {
    return this.get<ScoreBasic[]>(`${this.fmt("ScoresBasic")}/${pathSegment("date", date)}`, options);
  }

  /** Stadiums — `GET /{format}/Stadiums`. */
  async getStadiums(options: RequestOptions = {}): Promise<Stadium[]> {
    return this.get<Stadium[]>(this.fmt("Stadiums"), options);
  }

  /** Standings — `GET /{format}/Standings/{season}`. */
  async getStandings(season: string, options: RequestOptions = {}): Promise<Standing[]> {
    return this.get<Standing[]>(`${this.fmt("Standings")}/${pathSegment("season", season)}`, options);
  }

  /** Team Game Stats by Date — `GET /{format}/TeamGameStatsByDate/{date}`. */
  async getTeamGameStatsByDate(date: string, options: RequestOptions = {}): Promise<TeamGame[]> {
    return this.get<TeamGame[]>(`${this.fmt("TeamGameStatsByDate")}/${pathSegment("date", date)}`, options);
  }

  /** Team Game Logs By Season — `GET /{format}/TeamGameStatsBySeason/{season}/{teamid}/{numberofgames}`. */
  async getTeamGameLogsBySeason(
    season: string,
    teamId: string,
    numberOfGames: string,
    options: RequestOptions = {}
  ): Promise<TeamGame[]> {
    const path = `${this.fmt("TeamGameStatsBySeason")}/${pathSegment("season", season)}/${pathSegment(
      "teamid",
      teamId
    )}/${pathSegment("numberofgames", numberOfGames)}`;
    return this.get<TeamGame[]>(path, options);
  }

  /** Team Season Stats — `GET /{format}/TeamSeasonStats/{season}`. */
  async getTeamSeasonStats(season: string, options: RequestOptions = {}): Promise<TeamSeason[]> {
    return this.get<TeamSeason[]>(`${this.fmt("TeamSeasonStats")}/${pathSegment("season", season)}`, options);
  }

  /** Teams (Active) — `GET /{format}/teams`. */
  async getTeamsActive(options: RequestOptions = {}): Promise<Team[]> {
    return this.get<Team[]>(this.fmt("teams"), options);
  }

  private fmt(tail: string): string {
    return `/${pathSegment("format", this.format)}/${tail}`;
  }

  private get<T>(path: string, options: RequestOptions): Promise<T> {
    return this.request<T>("GET", path, { key: this.apiKey }, options);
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
        if (this.subscriptionKey !== undefined) {
          headers.set(SUBSCRIPTION_HEADER, sanitizeHeaderValue(this.subscriptionKey));
        }
        headers.set("Accept", "application/json");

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
