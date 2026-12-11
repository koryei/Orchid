/**
 * Zero-dependency TypeScript SDK for the SportsDataIO NFL v3 Stats API.
 *
 * Uses only Web Standards: fetch, URL, Headers and AbortController.
 * Every caller-controlled path segment, query entry and header is validated
 * before it reaches the wire (see {@link ./security}).
 */
import { pathFor, pathParamNames, ROUTES } from "./routes";
import {
  assertSafeHeader,
  assertSafePathValue,
  assertSafeQueryEntry,
  normalizeBaseUrl,
  normalizeRelativePath,
  redactText,
  redactValue,
} from "./security";

export { SDK_ENDPOINTS, pathFor, ROUTES } from "./routes";
export type { EndpointSpec } from "./routes";

/** Loose JSON object shape used for free-form SportsDataIO payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Path parameters accepted by every NFL v3 Stats operation. */
export interface PathParams {
  [name: string]: string | number;
}

/** Configuration for {@link NflStatsClient}. */
export interface NflStatsClientConfig {
  baseUrl?: string;
  apiKey?: string;
  apiKeyHeader?: string;
  apiKeyQueryParam?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class NflStatsApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "NflStatsApiError";
    this.status = status;
    this.body = body;
  }
}

/** Default base URL of the NFL v3 Stats API. */
export const DEFAULT_BASE_URL = "https://azure-api.sportsdata.io/v3/nfl/stats";

/** Header used for the `apiKeyHeader` security scheme in the OpenAPI spec. */
export const DEFAULT_API_KEY_HEADER = "Ocp-Apim-Subscription-Key";

/** Query parameter used for the `apiKeyQuery` security scheme in the OpenAPI spec. */
export const DEFAULT_API_KEY_QUERY_PARAM = "key";

/** Response format accepted by the `{format}` path parameter. */
export type ResponseFormat = "JSON" | "XML";

/** Player subcategory accepted by the box score delta endpoint. */
export type PlayersToInclude = "all" | "fantasy" | "idp";

/** Position filter accepted by the league leaders endpoints. */
export type LeaderPosition =
  | "ALL"
  | "OFFENSE"
  | "QB"
  | "RB"
  | "WR"
  | "TE"
  | "DEFENSE"
  | "DL"
  | "LB"
  | "DB"
  | "K";

/** Sort column accepted by the league leaders endpoints. */
export type LeaderColumn =
  | "FantasyPoints"
  | "PassingYards"
  | "RushingYards"
  | "Receptions"
  | "Sacks"
  | "Interceptions"
  | "Touchdowns";

/** Timeframe filter accepted by `/{format}/Timeframes/{type}`. */
export type TimeframeType = "current" | "upcoming" | "completed" | "recent" | "all";

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);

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

function backoffMs(attempt: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return 50 * (attempt + 1);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Fills `{name}` placeholders in an OpenAPI path template. */
export function fillPath(template: string, params: PathParams): string {
  return template.replace(/\{([^}]+)\}/g, (match, name: string) => {
    const value: string | number | undefined = params[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter "${name}" for ${template}`);
    }
    const text = String(value);
    assertSafePathValue(name, text);
    return encodeURIComponent(text);
  });
}

/**
 * Client for the SportsDataIO NFL v3 Stats API.
 *
 * All transport concerns (auth, timeouts, abort signals, retry with backoff)
 * live in one place; each endpoint method is a thin wrapper over `send`, which
 * resolves its OpenAPI path template from the shared route table.
 */
export class NflStatsClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;
  private readonly apiKey: string | undefined;
  private readonly apiKeyHeader: string;
  private readonly apiKeyQueryParam: string;

  constructor(config: NflStatsClientConfig = {}) {
    this.baseUrl = normalizeBaseUrl(config.baseUrl ?? DEFAULT_BASE_URL);
    this.defaultHeaders = { Accept: "application/json", ...config.headers };
    for (const [name, value] of Object.entries(this.defaultHeaders)) {
      assertSafeHeader(name, String(value));
    }
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
    this.apiKey = config.apiKey;
    this.apiKeyHeader = config.apiKeyHeader ?? DEFAULT_API_KEY_HEADER;
    this.apiKeyQueryParam = config.apiKeyQueryParam ?? DEFAULT_API_KEY_QUERY_PARAM;
    assertSafeHeader(this.apiKeyHeader, this.apiKey ?? "");
    assertSafeQueryEntry(this.apiKeyQueryParam, this.apiKey ?? "");
  }

  /** Secrets this client knows about, redacted from every error it raises. */
  private get secrets(): string[] {
    return [this.apiKey ?? "", ...Object.values(this.defaultHeaders)];
  }

  /** Resolves a filled endpoint path against the configured base URL. */
  buildUrl(path: string, query?: Record<string, string | number | undefined>): string {
    const base = new URL(this.baseUrl);
    const relative = normalizeRelativePath(path);
    const prefix = base.pathname.replace(/\/+$/, "");
    const url = new URL(`${base.origin}${prefix}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("Refusing to send a request to a foreign origin");
    }
    if (!url.pathname.startsWith(prefix === "" ? "/" : `${prefix}/`)) {
      throw new Error("Refusing to send a request outside the configured API path");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined) {
        const text = String(value);
        assertSafeQueryEntry(key, text);
        url.searchParams.set(key, text);
      }
    }
    return url.toString();
  }

  /**
   * Calls one OpenAPI operation by ID.
   *
   * `params` holds the path parameters (including `format`); the same values
   * are validated, encoded and interpolated into the operation's template.
   */
  async send<T>(operationId: string, params: PathParams, options?: RequestOptions): Promise<T> {
    const path = fillPath(pathFor(operationId), params);
    const query: Record<string, string> = {};
    if (this.apiKey !== undefined) {
      query[this.apiKeyQueryParam] = this.apiKey;
    }
    const url = this.buildUrl(path, query);
    const extraHeaders = options?.headers ?? {};
    for (const [name, value] of Object.entries(extraHeaders)) {
      assertSafeHeader(name, String(value));
    }
    const secrets = [...this.secrets, ...Object.values(extraHeaders)];
    const external = options?.signal ?? this.signal;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        if (this.apiKey !== undefined) {
          headers.set(this.apiKeyHeader, this.apiKey);
        }
        for (const [key, value] of Object.entries(extraHeaders)) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, { method: "GET", headers, signal: controller.signal });
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, response.headers.get("Retry-After")));
          continue;
        }
        throw new NflStatsApiError(
          redactText(`HTTP ${response.status} for GET ${path}`, secrets),
          response.status,
          redactValue(parsed, secrets)
        );
      } catch (error) {
        if (error instanceof NflStatsApiError || attempt >= this.maxRetries) {
          throw error;
        }
        await sleep(backoffMs(attempt, null));
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    throw new Error("unreachable");
  }
}

/**
 * Generated per-operation methods.
 *
 * The interface is type-only (erased at build time) while the loop below
 * installs one method per operation on the prototype, so the runtime bundle
 * carries a single dispatcher instead of 76 hand written wrappers.
 */
export interface NflStatsClient {
  activeBoxScores<T = JsonObject[]>(format?: ResponseFormat, options?: RequestOptions): Promise<T>;
  allTeams<T = JsonObject[]>(format?: ResponseFormat, options?: RequestOptions): Promise<T>;
  areGamesInProgress<T = boolean>(format?: ResponseFormat, options?: RequestOptions): Promise<T>;
  boxScore<T = JsonObject>(
    season: string,
    week: string,
    homeTeam: string,
    format?: ResponseFormat,
    options?: RequestOptions
  ): Promise<T>;
  boxScoreByScoreId<T = JsonObject>(
    scoreId: string | number,
    format?: ResponseFormat,
    options?: RequestOptions
  ): Promise<T>;
  boxScoreV3<T = JsonObject>(
    season: string,
    week: string,
    homeTeam: string,
    format?: ResponseFormat,
    options?: RequestOptions
  ): Promise<T>;
  boxScores<T = JsonObject[]>(
    season: string,
    week: string,
    format?: ResponseFormat,
    options?: RequestOptions
  ): Promise<T>;
  boxScoresDelta<T = JsonObject[]>(
    season: string,
    week: string,
    minutes: string | number,
    format?: ResponseFormat,
    options?: RequestOptions
  ): Promise<T>;
  boxScoresDeltaV3<T = JsonObject[]>(
    season: string,
    week: string,
    playersToInclude: PlayersToInclude,
    minutes: string | number,
    format?: ResponseFormat,
    options?: RequestOptions
  ): Promise<T>;
  byeWeeks<T = JsonObject[]>(season: string, format?: ResponseFormat, options?: RequestOptions): Promise<T>;
  currentSeason<T = number | null>(format?: ResponseFormat, options?: RequestOptions): Promise<T>;
  currentWeek<T = number | null>(format?: ResponseFormat, options?: RequestOptions): Promise<T>;
  dailyFantasyPlayers<T = JsonObject[]>(
    date: string,
    format?: ResponseFormat,
    options?: RequestOptions
  ): Promise<T>;
  dailyFantasyPoints<T = JsonObject[]>(
    date: string,
    format?: ResponseFormat,
    options?: RequestOptions
  ): Promise<T>;
  dfsSlatesByDate<T = JsonObject[]>(date: string, format?: ResponseFormat, options?: RequestOptions): Promise<T>;
  dfsSlatesByWeek<T = JsonObject[]>(
    season: string,
    week: string,
    format?: ResponseFormat,
    options?: RequestOptions
  ): Promise<T>;
  fantasyDefenseByGame<T = JsonObject[]>(
    season: string,
    week: string,
    format?: ResponseFormat,
    options?: RequestOptions
  ): Promise<T>;
  fantasyDefenseByGameByTeam<T = JsonObject>(
    season: string,
    week: string,
    team: string,
    format?: ResponseFormat,
    options?: RequestOptions
  ): Promise<T>;
  fantasyDefenseBySeason<T = JsonObject[]>(
    season: string,
    format?: ResponseFormat,
    options?: RequestOptions
  ): Promise<T>;
  fantasyDefenseBySeasonByTeam<T = JsonObject>(
    season: string,
    team: string,
    format?: ResponseFormat,
    options?: RequestOptions
  ): Promise<T>;
  fantasyPlayers<T = JsonObject[]>(format?: ResponseFormat, options?: RequestOptions): Promise<T>;
  idpFantasyPlayers<T = JsonObject[]>(format?: ResponseFormat, options?: RequestOptions): Promise<T>;
  finalBoxScores<T = JsonObject[]>(format?: ResponseFormat, options?: RequestOptions): Promise<T>;
  freeAgents<T = JsonObject[]>(format?: ResponseFormat, options?: RequestOptions): Promise<T>;
  leagueLeadersByWeek<T = JsonObject[]>(
    season: string,
    week: string,
    position: LeaderPosition,
    column: LeaderColumn,
    format?: ResponseFormat,
    options?: RequestOptions
  ): Promise<T>;
  gameStatsBySeason<T = JsonObject[]>(
    season: string,
    format?: ResponseFormat,
    options?: RequestOptions
  ): Promise<T>;
  gameStatsByWeek<T = JsonObject[]>(
    season: string,
    week: string,
    format?: ResponseFormat,
    options?: RequestOptions
  ): Promise<T>;
  injuries<T = JsonObject[]>(
    season: string,
    week: string,
    format?: ResponseFormat,
    options?: RequestOptions
  ): Promise<T>;
  injuriesByTeam<T = JsonObject[]>(
    season: string,
    week: string,
    team: string,
    format?: ResponseFormat,
    options?: RequestOptions
  ): Promise<T>;
  lastCompletedSeason<T = number | null>(format?: ResponseFormat, options?: RequestOptions): Promise<T>;
  lastCompletedWeek<T = number | null>(format?: ResponseFormat, options?: RequestOptions): Promise<T>;
  liveBoxScores<T = JsonObject[]>(format?: ResponseFormat, options?: RequestOptions): Promise<T>;
  news<T = JsonObject[]>(format?: ResponseFormat, options?: RequestOptions): Promise<T>;
  newsByDate<T = JsonObject[]>(date: string, format?: ResponseFormat, options?: RequestOptions): Promise<T>;
  newsByPlayer<T = JsonObject[]>(
    playerId: string | number,
    format?: ResponseFormat,
    options?: RequestOptions
  ): Promise<T>;
  newsByTeam<T = JsonObject[]>(team: string, format?: ResponseFormat, options?: RequestOptions): Promise<T>;
  player<T = JsonObject>(
    playerId: string | number,
    format?: ResponseFormat,
    options?: RequestOptions
  ): Promise<T>;
  playerGameRedZoneStatsInsideFive<T = JsonObject[]>(
    season: string,
    week: string,
    format?: ResponseFormat,
    options?: RequestOptions
  ): Promise<T>;
  playerGameRedZoneStatsInsideTen<T = JsonObject[]>(
    season: string,
    week: string,
    format?: ResponseFormat,
    options?: RequestOptions
  ): Promise<T>;
  playerGameRedZoneStats<T = JsonObject[]>(
    season: string,
    week: string,
    format?: ResponseFormat,
    options?: RequestOptions
  ): Promise<T>;
  playerGameStatsByPlayer<T = JsonObject>(
    season: string,
    week: string,
    playerId: string | number,
    format?: ResponseFormat,
    options?: RequestOptions
  ): Promise<T>;
  playerGameLogsBySeason<T = JsonObject[]>(
    season: string,
    playerId: string | number,
    numberOfGames: string | number,
    format?: ResponseFormat,
    options?: RequestOptions
  ): Promise<T>;
  playerGameStatsByTeam<T = JsonObject[]>(
    season: string,
    week: string,
    team: string,
    format?: ResponseFormat,
    options?: RequestOptions
  ): Promise<T>;
  playerGameStatsByWeek<T = JsonObject[]>(
    season: string,
    week: string,
    format?: ResponseFormat,
    options?: RequestOptions
  ): Promise<T>;
  playerGameStatsByWeekDelta<T = JsonObject[]>(
    season: string,
    week: string,
    minutes: string | number,
    format?: ResponseFormat,
    options?: RequestOptions
  ): Promise<T>;
  playerGameStatsDelta<T = JsonObject[]>(
    minutes: string | number,
    format?: ResponseFormat,
    options?: RequestOptions
  ): Promise<T>;
  playerOwnership<T = JsonObject[]>(
    season: string,
    week: string,
    format?: ResponseFormat,
    options?: RequestOptions
  ): Promise<T>;
  playerSeasonRedZoneStatsInsideFive<T = JsonObject[]>(
    season: string,
    format?: ResponseFormat,
    options?: RequestOptions
  ): Promise<T>;
  playerSeasonRedZoneStatsInsideTen<T = JsonObject[]>(
    season: string,
    format?: ResponseFormat,
    options?: RequestOptions
  ): Promise<T>;
  playerSeasonRedZoneStats<T = JsonObject[]>(
    season: string,
    format?: ResponseFormat,
    options?: RequestOptions
  ): Promise<T>;
  playerSeasonStats<T = JsonObject[]>(
    season: string,
    format?: ResponseFormat,
    options?: RequestOptions
  ): Promise<T>;
  playerSeasonStatsByPlayer<T = JsonObject[]>(
    season: string,
    playerId: string | number,
    format?: ResponseFormat,
    options?: RequestOptions
  ): Promise<T>;
  playerSeasonStatsByTeam<T = JsonObject[]>(
    season: string,
    team: string,
    format?: ResponseFormat,
    options?: RequestOptions
  ): Promise<T>;
  playerSeasonThirdDownStats<T = JsonObject[]>(
    season: string,
    format?: ResponseFormat,
    options?: RequestOptions
  ): Promise<T>;
  players<T = JsonObject[]>(format?: ResponseFormat, options?: RequestOptions): Promise<T>;
  playersByTeam<T = JsonObject[]>(team: string, format?: ResponseFormat, options?: RequestOptions): Promise<T>;
  proBowlers<T = JsonObject[]>(season: string, format?: ResponseFormat, options?: RequestOptions): Promise<T>;
  recentlyUpdatedBoxScores<T = JsonObject[]>(
    minutes: string | number,
    format?: ResponseFormat,
    options?: RequestOptions
  ): Promise<T>;
  rookies<T = JsonObject[]>(season: string, format?: ResponseFormat, options?: RequestOptions): Promise<T>;
  schedules<T = JsonObject[]>(season: string, format?: ResponseFormat, options?: RequestOptions): Promise<T>;
  scores<T = JsonObject[]>(season: string, format?: ResponseFormat, options?: RequestOptions): Promise<T>;
  scoresByDate<T = JsonObject[]>(date: string, format?: ResponseFormat, options?: RequestOptions): Promise<T>;
  scoresByWeek<T = JsonObject[]>(
    season: string,
    week: string,
    format?: ResponseFormat,
    options?: RequestOptions
  ): Promise<T>;
  leagueLeadersBySeason<T = JsonObject[]>(
    season: string,
    position: LeaderPosition,
    column: LeaderColumn,
    format?: ResponseFormat,
    options?: RequestOptions
  ): Promise<T>;
  simulatedBoxScoresV3<T = JsonObject[]>(
    numberOfPlays: string | number,
    format?: ResponseFormat,
    options?: RequestOptions
  ): Promise<T>;
  simulatedScores<T = JsonObject[]>(
    numberOfPlays: string | number,
    format?: ResponseFormat,
    options?: RequestOptions
  ): Promise<T>;
  stadiums<T = JsonObject[]>(format?: ResponseFormat, options?: RequestOptions): Promise<T>;
  standings<T = JsonObject[]>(season: string, format?: ResponseFormat, options?: RequestOptions): Promise<T>;
  teamGameStats<T = JsonObject[]>(
    season: string,
    week: string,
    format?: ResponseFormat,
    options?: RequestOptions
  ): Promise<T>;
  teamGameLogsBySeason<T = JsonObject[]>(
    season: string,
    teamId: string | number,
    numberOfGames: string | number,
    format?: ResponseFormat,
    options?: RequestOptions
  ): Promise<T>;
  teamSeasonStats<T = JsonObject[]>(
    season: string,
    format?: ResponseFormat,
    options?: RequestOptions
  ): Promise<T>;
  teams<T = JsonObject[]>(format?: ResponseFormat, options?: RequestOptions): Promise<T>;
  teamsBySeason<T = JsonObject[]>(season: string, format?: ResponseFormat, options?: RequestOptions): Promise<T>;
  timeframes<T = JsonObject[]>(
    type: TimeframeType,
    format?: ResponseFormat,
    options?: RequestOptions
  ): Promise<T>;
  upcomingSeason<T = number | null>(format?: ResponseFormat, options?: RequestOptions): Promise<T>;
  upcomingWeek<T = number | null>(format?: ResponseFormat, options?: RequestOptions): Promise<T>;
}

/**
 * Installs one method per route.
 *
 * Positional arguments map onto the template's path parameters in order, the
 * next argument is the optional `format` (defaulting to JSON) and the last one
 * is the optional request options bag.
 */
for (const [operationId, template, name] of ROUTES) {
  const names = pathParamNames(template);
  Object.defineProperty(NflStatsClient.prototype, name, {
    value: function dispatch(
      this: NflStatsClient,
      ...args: (string | number | RequestOptions | undefined)[]
    ): Promise<unknown> {
      const params: PathParams = { format: (args[names.length] as string | undefined) ?? "JSON" };
      names.forEach((param, index) => {
        params[param] = args[index] as string | number;
      });
      return this.send(operationId, params, args[names.length + 1] as RequestOptions | undefined);
    },
    writable: true,
    configurable: true,
  });
}

/** Creates a client with the given configuration. */
export function createClient(config: NflStatsClientConfig = {}): NflStatsClient {
  return new NflStatsClient(config);
}
