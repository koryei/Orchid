/**
 * Zero-dependency TypeScript SDK for the NHL v3 Play-by-Play API
 * (`apisguru-apis-sportsdata.io-nhl-v3-play-by-play-1.0-openapi`).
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
  { method: "GET", path: "/{format}/PlayByPlay/{gameid}", operationId: "PlayByPlay" },
  { method: "GET", path: "/{format}/PlayByPlayDelta/{date}/{minutes}", operationId: "PlayByPlayDelta" },
];

/** Response format accepted by every path of this API. */
export type ResponseFormat = "XML" | "JSON";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A penalty recorded during a period. */
export interface Penalty {
  readonly PenaltyID: number;
  readonly PeriodID: number;
  readonly Description?: string | null;
  readonly PenaltyMinutes?: number | null;
  readonly Sequence?: number | null;
  readonly TimeRemainingMinutes?: number | null;
  readonly TimeRemainingSeconds?: number | null;
  readonly IsBenchPenalty?: boolean | null;
  readonly PenalizedPlayerID?: number | null;
  readonly PenalizedTeamID?: number | null;
  readonly DrawnByPlayerID?: number | null;
  readonly DrawnByTeamID?: number | null;
  readonly BenchPenaltyServedByPlayerID?: number | null;
}

/** A scoring play recorded during a period. */
export interface ScoringPlay {
  readonly ScoringPlayID: number;
  readonly PeriodID: number;
  readonly AwayTeamScore?: number | null;
  readonly HomeTeamScore?: number | null;
  readonly ScoredByPlayerID?: number | null;
  readonly ScoredByTeamID?: number | null;
  readonly AllowedByTeamID?: number | null;
  readonly AssistedByPlayerID1?: number | null;
  readonly AssistedByPlayerID2?: number | null;
  readonly EmptyNet?: boolean | null;
  readonly PowerPlay?: boolean | null;
  readonly ShortHanded?: boolean | null;
  readonly Sequence?: number | null;
  readonly TimeRemainingMinutes?: number | null;
  readonly TimeRemainingSeconds?: number | null;
}

/** A single period of a game. */
export interface Period {
  readonly PeriodID: number;
  readonly GameID: number;
  readonly Name?: string | null;
  readonly AwayScore?: number | null;
  readonly HomeScore?: number | null;
  readonly Penalties?: readonly Penalty[];
  readonly ScoringPlays?: readonly ScoringPlay[];
}

/** Playoff series metadata attached to a game. */
export interface Series {
  readonly GameNumber: number;
  readonly HomeTeamWins: number;
  readonly AwayTeamWins: number;
  readonly MaxLength: number;
}

/** Game header metadata embedded in a play-by-play payload. */
export interface Game {
  readonly GameID: number;
  readonly HomeTeamID: number;
  readonly AwayTeamID: number;
  readonly GlobalGameID: number;
  readonly GlobalHomeTeamID: number;
  readonly GlobalAwayTeamID: number;
  readonly Season: number;
  readonly SeasonType: number;
  readonly HomeTeam?: string | null;
  readonly AwayTeam?: string | null;
  readonly HomeTeamScore?: number | null;
  readonly AwayTeamScore?: number | null;
  readonly Period?: string | null;
  readonly Status?: string | null;
  readonly DateTime?: string | null;
  readonly DateTimeUTC?: string | null;
  readonly Day?: string | null;
  readonly GameEndDateTime?: string | null;
  readonly Updated?: string | null;
  readonly IsClosed?: boolean | null;
  readonly NeutralVenue?: boolean | null;
  readonly LastPlay?: string | null;
  readonly TimeRemainingMinutes?: number | null;
  readonly TimeRemainingSeconds?: number | null;
  readonly Channel?: string | null;
  readonly Attendance?: number | null;
  readonly StadiumID?: number | null;
  readonly HomeRotationNumber?: number | null;
  readonly AwayRotationNumber?: number | null;
  readonly HomeTeamMoneyLine?: number | null;
  readonly AwayTeamMoneyLine?: number | null;
  readonly PointSpread?: number | null;
  readonly PointSpreadHomeTeamMoneyLine?: number | null;
  readonly PointSpreadAwayTeamMoneyLine?: number | null;
  readonly OverUnder?: number | null;
  readonly OverPayout?: number | null;
  readonly UnderPayout?: number | null;
  readonly Periods?: readonly Period[];
  readonly SeriesInfo?: Series;
}

/** A single play inside a play-by-play feed. */
export interface Play {
  readonly PlayID: number;
  readonly PeriodID: number;
  readonly Sequence: number;
  readonly Category?: string | null;
  readonly Type?: string | null;
  readonly Description?: string | null;
  readonly Team?: string | null;
  readonly TeamID?: number | null;
  readonly Opponent?: string | null;
  readonly OpponentID?: number | null;
  readonly PlayerID?: number | null;
  readonly OpposingPlayerID?: number | null;
  readonly FirstAssistedByPlayerID?: number | null;
  readonly SecondAssistedByPlayerID?: number | null;
  readonly HomeTeamScore?: number | null;
  readonly AwayTeamScore?: number | null;
  readonly ClockMinutes?: number | null;
  readonly ClockSeconds?: number | null;
  readonly PeriodName?: string | null;
  readonly PowerPlayTeam?: string | null;
  readonly PowerPlayTeamID?: number | null;
  readonly Created?: string | null;
  readonly Updated?: string | null;
}

/** Full play-by-play payload for one game. */
export interface PlayByPlay {
  readonly Game?: Game;
  readonly Plays?: readonly Play[];
}

/** Parameters accepted by {@link OrchidClient.playByPlay}. */
export interface PlayByPlayParams {
  /** GameID of an NHL game, e.g. `14620` or `16905`. */
  gameId: string;
  /** Response format, defaults to `JSON`. */
  format?: ResponseFormat;
  /** Per-call subscription key overriding the client key. */
  subscriptionKey?: string;
}

/** Parameters accepted by {@link OrchidClient.playByPlayDelta}. */
export interface PlayByPlayDeltaParams {
  /** Date of the game(s), e.g. `2018-JAN-31`. */
  date: string;
  /** How many minutes to look back, e.g. `1`, `2` or `all`. */
  minutes: string;
  /** Response format, defaults to `JSON`. */
  format?: ResponseFormat;
  /** Per-call subscription key overriding the client key. */
  subscriptionKey?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Subscription key sent as `Ocp-Apim-Subscription-Key` and `key`. */
  subscriptionKey?: string;
  /** Default response format for every call (default `JSON`). */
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

const DEFAULT_BASE_URL = "https://azure-api.sportsdata.io/v3/nhl/pbp";
const SUBSCRIPTION_HEADER = "Ocp-Apim-Subscription-Key";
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
  const trimmed = text.trim();
  if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
    try {
      return JSON.parse(trimmed) as unknown;
    } catch {
      if (ok) {
        throw new ApiError("Malformed JSON response", 200, text);
      }
      return text;
    }
  }
  return text;
}

/** Encode one path parameter, rejecting traversal and separator characters. */
function pathSegment(name: string, value: string): string {
  if (value.length === 0) {
    throw new Error(`Missing path parameter: ${name}`);
  }
  if (/[/\\?#%\u0000-\u001f]/.test(value) || value.includes("..")) {
    throw new Error(`Invalid path parameter: ${name}`);
  }
  return encodeURIComponent(value);
}

/**
 * Typed client for the NHL v3 Play-by-Play API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionKey: process.env.SUBSCRIPTION_KEY });
 * const feed = await client.playByPlay({ gameId: "14620" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly subscriptionKey: string | undefined;
  private readonly format: ResponseFormat;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionKey = options.subscriptionKey;
    this.format = options.format ?? "JSON";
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

  /** `GET /{format}/PlayByPlay/{gameid}` — full play-by-play feed for one game. */
  async playByPlay(params: PlayByPlayParams, options: RequestOptions = {}): Promise<PlayByPlay> {
    const format = params.format ?? this.format;
    const path = `/${pathSegment("format", format)}/PlayByPlay/${pathSegment("gameid", params.gameId)}`;
    return this.request<PlayByPlay>("GET", path, this.authQuery(params.subscriptionKey), options);
  }

  /** `GET /{format}/PlayByPlayDelta/{date}/{minutes}` — plays changed in the last N minutes. */
  async playByPlayDelta(
    params: PlayByPlayDeltaParams,
    options: RequestOptions = {}
  ): Promise<PlayByPlay[]> {
    const format = params.format ?? this.format;
    const path = `/${pathSegment("format", format)}/PlayByPlayDelta/${pathSegment("date", params.date)}/${pathSegment("minutes", params.minutes)}`;
    return this.request<PlayByPlay[]>("GET", path, this.authQuery(params.subscriptionKey), options);
  }

  private authQuery(override: string | undefined): Record<string, QueryValue> {
    const key = override ?? this.subscriptionKey;
    return key === undefined ? {} : { key };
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
        if (this.subscriptionKey !== undefined && url.searchParams.get("key") !== null) {
          headers.set(SUBSCRIPTION_HEADER, sanitizeHeaderValue(url.searchParams.get("key") ?? ""));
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
