/**
 * Zero-dependency TypeScript SDK for the SportsDataIO NBA v3 Stats API
 * (`apisguru-apis-sportsdata.io-nba-v3-stats-1.0-openapi`).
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
  { method: "GET", path: "/{format}/AllStars/{season}", operationId: "AllStars" },
  { method: "GET", path: "/{format}/AllTeams", operationId: "TeamsAll" },
  { method: "GET", path: "/{format}/AreAnyGamesInProgress", operationId: "AreGamesInProgress" },
  { method: "GET", path: "/{format}/BoxScore/{gameid}", operationId: "BoxScore" },
  { method: "GET", path: "/{format}/BoxScores/{date}", operationId: "BoxScoresByDate" },
  { method: "GET", path: "/{format}/BoxScoresDelta/{date}/{minutes}", operationId: "BoxScoresByDateDelta" },
  { method: "GET", path: "/{format}/CurrentSeason", operationId: "CurrentSeason" },
  { method: "GET", path: "/{format}/DfsSlatesByDate/{date}", operationId: "DfsSlatesByDate" },
  { method: "GET", path: "/{format}/FreeAgents", operationId: "PlayerDetailsByFreeAgent" },
  { method: "GET", path: "/{format}/Games/{season}", operationId: "Schedules" },
  { method: "GET", path: "/{format}/GamesByDate/{date}", operationId: "GamesByDate" },
  { method: "GET", path: "/{format}/News", operationId: "News" },
  { method: "GET", path: "/{format}/NewsByDate/{date}", operationId: "NewsByDate" },
  { method: "GET", path: "/{format}/NewsByPlayerID/{playerid}", operationId: "NewsByPlayer" },
  { method: "GET", path: "/{format}/Player/{playerid}", operationId: "PlayerDetailsByPlayer" },
  { method: "GET", path: "/{format}/PlayerGameStatsByDate/{date}", operationId: "PlayerGameStatsByDate" },
  {
    method: "GET",
    path: "/{format}/PlayerGameStatsByPlayer/{date}/{playerid}",
    operationId: "PlayerGameStatsByPlayer",
  },
  {
    method: "GET",
    path: "/{format}/PlayerGameStatsBySeason/{season}/{playerid}/{numberofgames}",
    operationId: "PlayerGameLogsBySeason",
  },
  { method: "GET", path: "/{format}/PlayerSeasonStats/{season}", operationId: "PlayerSeasonStats" },
  {
    method: "GET",
    path: "/{format}/PlayerSeasonStatsByPlayer/{season}/{playerid}",
    operationId: "PlayerSeasonStatsByPlayer",
  },
  {
    method: "GET",
    path: "/{format}/PlayerSeasonStatsByTeam/{season}/{team}",
    operationId: "PlayerSeasonStatsByTeam",
  },
  { method: "GET", path: "/{format}/Players", operationId: "PlayerDetailsByActive" },
  { method: "GET", path: "/{format}/Players/{team}", operationId: "PlayersByTeam" },
  { method: "GET", path: "/{format}/Stadiums", operationId: "Stadiums" },
  { method: "GET", path: "/{format}/Standings/{season}", operationId: "Standings" },
  { method: "GET", path: "/{format}/TeamGameStatsByDate/{date}", operationId: "TeamGameStatsByDate" },
  {
    method: "GET",
    path: "/{format}/TeamGameStatsBySeason/{season}/{teamid}/{numberofgames}",
    operationId: "TeamGameLogsBySeason",
  },
  { method: "GET", path: "/{format}/TeamSeasonStats/{season}", operationId: "TeamSeasonStats" },
  {
    method: "GET",
    path: "/{format}/TeamStatsAllowedByPosition/{season}",
    operationId: "TeamStatsAllowedByPosition",
  },
  { method: "GET", path: "/{format}/teams", operationId: "TeamsActive" },
];

/** Response format accepted by every operation. */
export type Format = "JSON" | "XML";

/** Where the subscription key is sent. */
export type ApiKeyLocation = "header" | "query";

/** JSON value returned by the API. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Constructor options for {@link NbaStatsClient}. */
export interface ClientOptions {
  /** API root, defaults to the HTTPS server of the OpenAPI document. */
  baseUrl?: string;
  /** Subscription key sent as `Ocp-Apim-Subscription-Key` (or `key` query). */
  apiKey?: string;
  /** Where to send the subscription key (default `header`). */
  apiKeyLocation?: ApiKeyLocation;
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

const DEFAULT_BASE_URL = "https://azure-api.sportsdata.io/v3/nba/stats";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const FORMATS: readonly Format[] = ["JSON", "XML"];

function normalizeFormat(format: Format | undefined): Format {
  if (format === undefined) {
    return "JSON";
  }
  const upper = String(format).toUpperCase();
  if (upper !== "JSON" && upper !== "XML") {
    throw new Error(`Invalid format: ${String(format)} (expected one of ${FORMATS.join(", ")})`);
  }
  return upper;
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(name: string, value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error(`Empty path parameter: ${name}`);
  }
  if (/\.\.|[/\\]|%2e|%2f|%5c/i.test(raw) || /[\r\n\0]/.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** JSON-decode a body, falling back to the raw text for XML or free-form payloads. */
function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

/**
 * Typed client for the SportsDataIO NBA v3 Stats API.
 *
 * @example
 * const client = new NbaStatsClient({ apiKey: process.env.SPORTSDATA_KEY });
 * const standings = await client.standings("2024");
 */
export class NbaStatsClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly apiKeyLocation: ApiKeyLocation;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.apiKeyLocation = options.apiKeyLocation ?? "header";
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    path: string,
    pathParams: Record<string, PathValue> = {},
    query?: Record<string, QueryValue>
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(key, value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    if (this.apiKey !== undefined && this.apiKeyLocation === "query") {
      url.searchParams.set("key", this.apiKey);
    }
    return url;
  }

  /**
   * Low-level GET for a known endpoint path with per-call options.
   * Useful to pass an `AbortSignal` to any operation.
   */
  send(
    path: string,
    pathParams: Record<string, PathValue> = {},
    format: Format = "JSON",
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.get(path, pathParams, format, undefined, options);
  }

  /** `GET /{format}/AllStars/{season}` — league All-Stars of a season. */
  allStars(season: string, format: Format = "JSON"): Promise<JsonValue> {
    return this.get("/{format}/AllStars/{season}", { season }, format);
  }

  /** `GET /{format}/AllTeams` — every NBA team, active or not. */
  teamsAll(format: Format = "JSON"): Promise<JsonValue> {
    return this.get("/{format}/AllTeams", {}, format);
  }

  /** `GET /{format}/AreAnyGamesInProgress` — true when at least one game is live. */
  areGamesInProgress(format: Format = "JSON"): Promise<JsonValue> {
    return this.get("/{format}/AreAnyGamesInProgress", {}, format);
  }

  /** `GET /{format}/BoxScore/{gameid}` — box score of one game. */
  boxScore(gameid: string, format: Format = "JSON"): Promise<JsonValue> {
    return this.get("/{format}/BoxScore/{gameid}", { gameid }, format);
  }

  /** `GET /{format}/BoxScores/{date}` — box scores of every game of a date. */
  boxScoresByDate(date: string, format: Format = "JSON"): Promise<JsonValue> {
    return this.get("/{format}/BoxScores/{date}", { date }, format);
  }

  /** `GET /{format}/BoxScoresDelta/{date}/{minutes}` — box scores changed recently. */
  boxScoresByDateDelta(date: string, minutes: string, format: Format = "JSON"): Promise<JsonValue> {
    return this.get("/{format}/BoxScoresDelta/{date}/{minutes}", { date, minutes }, format);
  }

  /** `GET /{format}/CurrentSeason` — the season currently being played. */
  currentSeason(format: Format = "JSON"): Promise<JsonValue> {
    return this.get("/{format}/CurrentSeason", {}, format);
  }

  /** `GET /{format}/DfsSlatesByDate/{date}` — daily fantasy slates of a date. */
  dfsSlatesByDate(date: string, format: Format = "JSON"): Promise<JsonValue> {
    return this.get("/{format}/DfsSlatesByDate/{date}", { date }, format);
  }

  /** `GET /{format}/FreeAgents` — player details of free agents. */
  freeAgents(format: Format = "JSON"): Promise<JsonValue> {
    return this.get("/{format}/FreeAgents", {}, format);
  }

  /** `GET /{format}/Games/{season}` — schedule of a season. */
  schedules(season: string, format: Format = "JSON"): Promise<JsonValue> {
    return this.get("/{format}/Games/{season}", { season }, format);
  }

  /** `GET /{format}/GamesByDate/{date}` — games played on a date. */
  gamesByDate(date: string, format: Format = "JSON"): Promise<JsonValue> {
    return this.get("/{format}/GamesByDate/{date}", { date }, format);
  }

  /** `GET /{format}/News` — latest league news. */
  news(format: Format = "JSON"): Promise<JsonValue> {
    return this.get("/{format}/News", {}, format);
  }

  /** `GET /{format}/NewsByDate/{date}` — news published on a date. */
  newsByDate(date: string, format: Format = "JSON"): Promise<JsonValue> {
    return this.get("/{format}/NewsByDate/{date}", { date }, format);
  }

  /** `GET /{format}/NewsByPlayerID/{playerid}` — news about one player. */
  newsByPlayer(playerid: string, format: Format = "JSON"): Promise<JsonValue> {
    return this.get("/{format}/NewsByPlayerID/{playerid}", { playerid }, format);
  }

  /** `GET /{format}/Player/{playerid}` — details of one player. */
  playerDetailsByPlayer(playerid: string, format: Format = "JSON"): Promise<JsonValue> {
    return this.get("/{format}/Player/{playerid}", { playerid }, format);
  }

  /** `GET /{format}/PlayerGameStatsByDate/{date}` — player game stats of a date. */
  playerGameStatsByDate(date: string, format: Format = "JSON"): Promise<JsonValue> {
    return this.get("/{format}/PlayerGameStatsByDate/{date}", { date }, format);
  }

  /** `GET /{format}/PlayerGameStatsByPlayer/{date}/{playerid}` — one player's game stats. */
  playerGameStatsByPlayer(date: string, playerid: string, format: Format = "JSON"): Promise<JsonValue> {
    return this.get("/{format}/PlayerGameStatsByPlayer/{date}/{playerid}", { date, playerid }, format);
  }

  /** `GET /{format}/PlayerGameStatsBySeason/{season}/{playerid}/{numberofgames}` — game log. */
  playerGameLogsBySeason(
    season: string,
    playerid: string,
    numberofgames: string,
    format: Format = "JSON"
  ): Promise<JsonValue> {
    return this.get(
      "/{format}/PlayerGameStatsBySeason/{season}/{playerid}/{numberofgames}",
      { season, playerid, numberofgames },
      format
    );
  }

  /** `GET /{format}/PlayerSeasonStats/{season}` — season stats of every player. */
  playerSeasonStats(season: string, format: Format = "JSON"): Promise<JsonValue> {
    return this.get("/{format}/PlayerSeasonStats/{season}", { season }, format);
  }

  /** `GET /{format}/PlayerSeasonStatsByPlayer/{season}/{playerid}` — one player's season stats. */
  playerSeasonStatsByPlayer(season: string, playerid: string, format: Format = "JSON"): Promise<JsonValue> {
    return this.get("/{format}/PlayerSeasonStatsByPlayer/{season}/{playerid}", { season, playerid }, format);
  }

  /** `GET /{format}/PlayerSeasonStatsByTeam/{season}/{team}` — season stats of a team's players. */
  playerSeasonStatsByTeam(season: string, team: string, format: Format = "JSON"): Promise<JsonValue> {
    return this.get("/{format}/PlayerSeasonStatsByTeam/{season}/{team}", { season, team }, format);
  }

  /** `GET /{format}/Players` — active players. */
  players(format: Format = "JSON"): Promise<JsonValue> {
    return this.get("/{format}/Players", {}, format);
  }

  /** `GET /{format}/Players/{team}` — active players of a team. */
  playersByTeam(team: string, format: Format = "JSON"): Promise<JsonValue> {
    return this.get("/{format}/Players/{team}", { team }, format);
  }

  /** `GET /{format}/Stadiums` — every arena. */
  stadiums(format: Format = "JSON"): Promise<JsonValue> {
    return this.get("/{format}/Stadiums", {}, format);
  }

  /** `GET /{format}/Standings/{season}` — standings of a season. */
  standings(season: string, format: Format = "JSON"): Promise<JsonValue> {
    return this.get("/{format}/Standings/{season}", { season }, format);
  }

  /** `GET /{format}/TeamGameStatsByDate/{date}` — team game stats of a date. */
  teamGameStatsByDate(date: string, format: Format = "JSON"): Promise<JsonValue> {
    return this.get("/{format}/TeamGameStatsByDate/{date}", { date }, format);
  }

  /** `GET /{format}/TeamGameStatsBySeason/{season}/{teamid}/{numberofgames}` — team game log. */
  teamGameLogsBySeason(
    season: string,
    teamid: string,
    numberofgames: string,
    format: Format = "JSON"
  ): Promise<JsonValue> {
    return this.get(
      "/{format}/TeamGameStatsBySeason/{season}/{teamid}/{numberofgames}",
      { season, teamid, numberofgames },
      format
    );
  }

  /** `GET /{format}/TeamSeasonStats/{season}` — season stats of every team. */
  teamSeasonStats(season: string, format: Format = "JSON"): Promise<JsonValue> {
    return this.get("/{format}/TeamSeasonStats/{season}", { season }, format);
  }

  /** `GET /{format}/TeamStatsAllowedByPosition/{season}` — stats allowed by position. */
  teamStatsAllowedByPosition(season: string, format: Format = "JSON"): Promise<JsonValue> {
    return this.get("/{format}/TeamStatsAllowedByPosition/{season}", { season }, format);
  }

  /** `GET /{format}/teams` — active teams. */
  teamsActive(format: Format = "JSON"): Promise<JsonValue> {
    return this.get("/{format}/teams", {}, format);
  }

  private async get(
    path: string,
    pathParams: Record<string, PathValue>,
    format: Format = "JSON",
    query?: Record<string, QueryValue>,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    const formatParam = normalizeFormat(format);
    return this.request("GET", path, { format: formatParam, ...pathParams }, query, options);
  }

  private async request(
    method: string,
    path: string,
    pathParams: Record<string, PathValue>,
    query: Record<string, QueryValue> | undefined,
    options: RequestOptions
  ): Promise<JsonValue> {
    const url = this.buildUrl(path, pathParams, query);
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
        if (this.apiKey !== undefined && this.apiKeyLocation === "header") {
          headers.set("Ocp-Apim-Subscription-Key", sanitizeHeaderValue(this.apiKey));
        }
        headers.set("Accept", "application/json");

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text);

        if (response.ok) {
          return parsed as JsonValue;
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

/** Convenience factory mirroring `new NbaStatsClient(options)`. */
export function createClient(options: ClientOptions = {}): NbaStatsClient {
  return new NbaStatsClient(options);
}
