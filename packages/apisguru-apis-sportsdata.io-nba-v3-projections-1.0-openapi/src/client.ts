/**
 * Zero-dependency TypeScript SDK for the NBA v3 Projections API
 * (`apisguru-apis-sportsdata.io-nba-v3-projections-1.0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

import type {
  DfsSlate,
  Player,
  PlayerGameProjection,
  PlayerSeasonProjection,
  ResponseFormat,
  StartingLineups,
  TeamDepthChart,
} from "./types";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/{format}/DepthCharts", operationId: "DepthCharts" },
  { method: "GET", path: "/{format}/DfsSlatesByDate/{date}", operationId: "DfsSlatesByDate" },
  { method: "GET", path: "/{format}/InjuredPlayers", operationId: "InjuredPlayers" },
  {
    method: "GET",
    path: "/{format}/PlayerGameProjectionStatsByDate/{date}",
    operationId: "ProjectedPlayerGameStatsByDateWInjuriesDfsSalaries",
  },
  {
    method: "GET",
    path: "/{format}/PlayerGameProjectionStatsByPlayer/{date}/{playerid}",
    operationId: "ProjectedPlayerGameStatsByPlayerWInjuriesDfsSalaries",
  },
  {
    method: "GET",
    path: "/{format}/PlayerSeasonProjectionStats/{season}",
    operationId: "ProjectedPlayerSeasonStats",
  },
  {
    method: "GET",
    path: "/{format}/PlayerSeasonProjectionStatsByPlayer/{season}/{playerid}",
    operationId: "ProjectedPlayerSeasonStatsByPlayer",
  },
  {
    method: "GET",
    path: "/{format}/PlayerSeasonProjectionStatsByTeam/{season}/{team}",
    operationId: "ProjectedPlayerSeasonStatsByTeam",
  },
  { method: "GET", path: "/{format}/StartingLineupsByDate/{date}", operationId: "StartingLineupsByDate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Subscription key sent as the `key` query parameter. */
  apiKey?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Default response format used when a call omits it (default `JSON`). */
  format?: ResponseFormat;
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

/** Options shared by every operation: response format plus request options. */
export interface FormatParams extends RequestOptions {
  format?: ResponseFormat;
}

/** Parameters for operations keyed by a date. */
export interface DateParams extends FormatParams {
  date: string;
}

/** Parameters for operations keyed by a season. */
export interface SeasonParams extends FormatParams {
  season: string;
}

/** Parameters for operations keyed by a season and a player. */
export interface SeasonPlayerParams extends SeasonParams {
  playerid: string;
}

/** Parameters for operations keyed by a season and a team. */
export interface SeasonTeamParams extends SeasonParams {
  team: string;
}

/** Parameters for operations keyed by a date and a player. */
export interface DatePlayerParams extends DateParams {
  playerid: string;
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

const DEFAULT_BASE_URL = "http://azure-api.sportsdata.io/v3/nba/projections";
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

function segment(name: string, value: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${name}`);
  }
  if (value === "." || value === "..") {
    throw new Error(`Invalid path parameter ${name}: ${value}`);
  }
  return encodeURIComponent(value);
}

/**
 * Typed client for the NBA v3 Projections API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.SPORTSDATA_KEY });
 * const players = await client.injuredPlayers();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly format: ResponseFormat;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.format = options.format ?? "JSON";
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

  /** `GET /{format}/DepthCharts` — depth chart for every NBA team. */
  depthCharts(params: FormatParams = {}): Promise<TeamDepthChart[]> {
    return this.request<TeamDepthChart[]>("GET", `/${this.fmt(params)}/DepthCharts`, {}, params);
  }

  /** `GET /{format}/DfsSlatesByDate/{date}` — DFS slates for a date. */
  dfsSlatesByDate(params: DateParams): Promise<DfsSlate[]> {
    const path = `/${this.fmt(params)}/DfsSlatesByDate/${segment("date", params.date)}`;
    return this.request<DfsSlate[]>("GET", path, {}, params);
  }

  /** `GET /{format}/InjuredPlayers` — currently injured players with details. */
  injuredPlayers(params: FormatParams = {}): Promise<Player[]> {
    return this.request<Player[]>("GET", `/${this.fmt(params)}/InjuredPlayers`, {}, params);
  }

  /** `GET /{format}/PlayerGameProjectionStatsByDate/{date}` — projected game stats for a date. */
  playerGameProjectionStatsByDate(params: DateParams): Promise<PlayerGameProjection[]> {
    const path = `/${this.fmt(params)}/PlayerGameProjectionStatsByDate/${segment("date", params.date)}`;
    return this.request<PlayerGameProjection[]>("GET", path, {}, params);
  }

  /** `GET /{format}/PlayerGameProjectionStatsByPlayer/{date}/{playerid}` — projected game stats for one player. */
  playerGameProjectionStatsByPlayer(params: DatePlayerParams): Promise<PlayerGameProjection> {
    const path =
      `/${this.fmt(params)}/PlayerGameProjectionStatsByPlayer/${segment("date", params.date)}` +
      `/${segment("playerid", params.playerid)}`;
    return this.request<PlayerGameProjection>("GET", path, {}, params);
  }

  /** `GET /{format}/PlayerSeasonProjectionStats/{season}` — projected season stats. */
  playerSeasonProjectionStats(params: SeasonParams): Promise<PlayerSeasonProjection[]> {
    const path = `/${this.fmt(params)}/PlayerSeasonProjectionStats/${segment("season", params.season)}`;
    return this.request<PlayerSeasonProjection[]>("GET", path, {}, params);
  }

  /** `GET /{format}/PlayerSeasonProjectionStatsByPlayer/{season}/{playerid}` — projected season stats for one player. */
  playerSeasonProjectionStatsByPlayer(params: SeasonPlayerParams): Promise<PlayerSeasonProjection> {
    const path =
      `/${this.fmt(params)}/PlayerSeasonProjectionStatsByPlayer/${segment("season", params.season)}` +
      `/${segment("playerid", params.playerid)}`;
    return this.request<PlayerSeasonProjection>("GET", path, {}, params);
  }

  /** `GET /{format}/PlayerSeasonProjectionStatsByTeam/{season}/{team}` — projected season stats for a team. */
  playerSeasonProjectionStatsByTeam(params: SeasonTeamParams): Promise<PlayerSeasonProjection[]> {
    const path =
      `/${this.fmt(params)}/PlayerSeasonProjectionStatsByTeam/${segment("season", params.season)}` +
      `/${segment("team", params.team)}`;
    return this.request<PlayerSeasonProjection[]>("GET", path, {}, params);
  }

  /** `GET /{format}/StartingLineupsByDate/{date}` — projected and confirmed starting lineups. */
  startingLineupsByDate(params: DateParams): Promise<StartingLineups[]> {
    const path = `/${this.fmt(params)}/StartingLineupsByDate/${segment("date", params.date)}`;
    return this.request<StartingLineups[]>("GET", path, {}, params);
  }

  private fmt(params: FormatParams): ResponseFormat {
    return params.format ?? this.format;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, { key: this.apiKey, ...query });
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
