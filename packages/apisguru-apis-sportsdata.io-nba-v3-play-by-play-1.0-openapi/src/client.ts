/**
 * Zero-dependency TypeScript SDK for the NBA v3 Play-by-Play API
 * (`apisguru-apis-sportsdata.io-nba-v3-play-by-play-1.0-openapi`).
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

/** A single scoring quarter of a game. */
export interface Quarter {
  AwayScore?: number | null;
  GameID: number;
  HomeScore?: number | null;
  Name?: string | null;
  Number: number;
  QuarterID: number;
}

/** Best-of series metadata for playoff games. */
export interface Series {
  AwayTeamWins: number;
  GameNumber: number;
  HomeTeamWins: number;
  MaxLength: number;
}

/** Game header metadata. */
export interface Game {
  AlternateID?: number | null;
  Attendance?: number | null;
  AwayRotationNumber?: number | null;
  AwayTeam?: string | null;
  AwayTeamID: number;
  AwayTeamMoneyLine?: number | null;
  AwayTeamScore?: number | null;
  Channel?: string | null;
  CrewChiefID?: number | null;
  DateTime?: string | null;
  DateTimeUTC?: string | null;
  Day?: string | null;
  GameEndDateTime?: string | null;
  GameID: number;
  GlobalAwayTeamID: number;
  GlobalGameID: number;
  GlobalHomeTeamID: number;
  HomeRotationNumber?: number | null;
  HomeTeam?: string | null;
  HomeTeamID: number;
  HomeTeamMoneyLine?: number | null;
  HomeTeamScore?: number | null;
  IsClosed: boolean;
  LastPlay?: string | null;
  NeutralVenue?: boolean | null;
  OverPayout?: number | null;
  OverUnder?: number | null;
  PointSpread?: number | null;
  PointSpreadAwayTeamMoneyLine?: number | null;
  PointSpreadHomeTeamMoneyLine?: number | null;
  Quarter?: string | null;
  Quarters?: Quarter[];
  RefereeID?: number | null;
  Season: number;
  SeasonType: number;
  SeriesInfo?: Series;
  StadiumID?: number | null;
  Status?: string | null;
  TimeRemainingMinutes?: number | null;
  TimeRemainingSeconds?: number | null;
  UmpireID?: number | null;
  UnderPayout?: number | null;
  Updated?: string | null;
}

/** A single play-by-play event. */
export interface Play {
  AssistedByPlayerID?: number | null;
  AwayPlayerID?: number | null;
  AwayTeamScore?: number | null;
  BaselineOffsetPercentage?: number | null;
  BlockedByPlayerID?: number | null;
  Category?: string | null;
  Coordinates?: string | null;
  Created?: string | null;
  Description?: string | null;
  FastBreak?: boolean | null;
  HomePlayerID?: number | null;
  HomeTeamScore?: number | null;
  Opponent?: string | null;
  OpponentID?: number | null;
  PlayID: number;
  PlayerID?: number | null;
  Points?: number | null;
  PotentialPoints?: number | null;
  QuarterID: number;
  QuarterName?: string | null;
  ReceivingPlayerID?: number | null;
  ReceivingTeam?: string | null;
  ReceivingTeamID?: number | null;
  Sequence: number;
  ShotMade?: boolean | null;
  SideOfBasket?: string | null;
  SidelineOffsetPercentage?: number | null;
  StolenByPlayerID?: number | null;
  SubstituteInPlayerID?: number | null;
  SubstituteOutPlayerID?: number | null;
  Team?: string | null;
  TeamID?: number | null;
  TimeRemainingMinutes?: number | null;
  TimeRemainingSeconds?: number | null;
  Type?: string | null;
  Updated?: string | null;
}

/** Full play-by-play payload for one game. */
export interface PlayByPlay {
  Game?: Game;
  Plays?: Play[];
  Quarters?: Quarter[];
}

/** Parameters accepted by {@link OrchidClient.playByPlay}. */
export interface PlayByPlayParams {
  /** Desired response format, `XML` (server default) or `JSON`. */
  format: ResponseFormat;
  /** GameID of an NBA game, e.g. `14620` or `16905`. */
  gameid: string;
}

/** Parameters accepted by {@link OrchidClient.playByPlayDelta}. */
export interface PlayByPlayDeltaParams {
  /** Desired response format, `XML` (server default) or `JSON`. */
  format: ResponseFormat;
  /** Date of the game(s), e.g. `2016-OCT-31` or `2017-JAN-15`. */
  date: string;
  /** Only plays changed in the last X minutes: `1`, `2` ... `all`. */
  minutes: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Subscription key sent as the `Ocp-Apim-Subscription-Key` header. */
  apiKey?: string;
  /** Send the subscription key as the `key` query parameter instead of a header. */
  queryKey?: boolean;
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

const DEFAULT_BASE_URL = "https://azure-api.sportsdata.io/v3/nba/pbp";
const SUBSCRIPTION_KEY_HEADER = "Ocp-Apim-Subscription-Key";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Percent-encode a single path segment, rejecting traversal sequences. */
function segment(value: string): string {
  if (value.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (value.includes("/") || value.includes("\\") || value.includes("..")) {
    throw new Error(`Invalid path parameter: ${value}`);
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
 * Typed client for the NBA v3 Play-by-Play API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.SPORTSDATA_KEY });
 * const feed = await client.playByPlay({ format: "JSON", gameid: "14620" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly queryKey: boolean;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.queryKey = options.queryKey ?? false;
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

  /** `GET /{format}/PlayByPlay/{gameid}` — full play-by-play for one game. */
  async playByPlay(params: PlayByPlayParams, options: RequestOptions = {}): Promise<PlayByPlay> {
    return this.request<PlayByPlay>(
      "GET",
      `/${segment(params.format)}/PlayByPlay/${segment(params.gameid)}`,
      {},
      options
    );
  }

  /** `GET /{format}/PlayByPlayDelta/{date}/{minutes}` — plays changed in the last X minutes. */
  async playByPlayDelta(
    params: PlayByPlayDeltaParams,
    options: RequestOptions = {}
  ): Promise<PlayByPlay[]> {
    return this.request<PlayByPlay[]>(
      "GET",
      `/${segment(params.format)}/PlayByPlayDelta/${segment(params.date)}/${segment(params.minutes)}`,
      {},
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<T> {
    const effectiveQuery: Record<string, QueryValue> = { ...query };
    if (this.queryKey && this.apiKey !== undefined) {
      effectiveQuery.key = this.apiKey;
    }
    const url = this.buildUrl(path, effectiveQuery);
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
        if (this.apiKey !== undefined && !this.queryKey) {
          headers.set(SUBSCRIPTION_KEY_HEADER, sanitizeHeaderValue(this.apiKey));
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
