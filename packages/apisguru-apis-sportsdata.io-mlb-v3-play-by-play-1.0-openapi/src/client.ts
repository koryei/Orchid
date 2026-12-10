/**
 * Zero-dependency TypeScript SDK for the MLB v3 Play-by-Play API
 * (`apisguru-apis-sportsdata.io-mlb-v3-play-by-play-1.0-openapi`).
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

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Response format accepted by the path `format` parameter. */
export type ResponseFormat = "XML" | "JSON";

/** A single pitch within a play. */
export interface Pitch {
  readonly PitchID: number;
  readonly PlayID: number;
  readonly PitchNumberThisAtBat?: number | null;
  readonly PitcherID?: number | null;
  readonly HitterID?: number | null;
  readonly Outs?: number | null;
  readonly BallsBeforePitch?: number | null;
  readonly StrikesBeforePitch?: number | null;
  readonly Ball?: boolean | null;
  readonly Strike?: boolean | null;
  readonly Foul?: boolean | null;
  readonly Swinging?: boolean | null;
  readonly Looking?: boolean | null;
}

/** A single play-by-play entry. */
export interface Play {
  readonly PlayID: number;
  readonly InningID: number;
  readonly InningNumber?: number | null;
  readonly InningHalf?: string | null;
  readonly PlayNumber?: number | null;
  readonly Description?: string | null;
  readonly Result?: string | null;
  readonly HitterID?: number | null;
  readonly HitterName?: string | null;
  readonly HitterBatHand?: string | null;
  readonly HitterTeamID?: number | null;
  readonly HitterPosition?: string | null;
  readonly PitcherID?: number | null;
  readonly PitcherName?: string | null;
  readonly PitcherThrowHand?: string | null;
  readonly PitcherTeamID?: number | null;
  readonly Balls?: number | null;
  readonly Strikes?: number | null;
  readonly Outs?: number | null;
  readonly AwayTeamRuns?: number | null;
  readonly HomeTeamRuns?: number | null;
  readonly RunsBattedIn?: number | null;
  readonly AtBat?: boolean | null;
  readonly Hit?: boolean | null;
  readonly Error?: boolean | null;
  readonly Out?: boolean | null;
  readonly Sacrifice?: boolean | null;
  readonly Strikeout?: boolean | null;
  readonly Walk?: boolean | null;
  readonly Runner1ID?: number | null;
  readonly Runner2ID?: number | null;
  readonly Runner3ID?: number | null;
  readonly Updated?: string | null;
  readonly Pitches?: readonly Pitch[];
}

/** Inning line score entry. */
export interface Inning {
  readonly InningID: number;
  readonly GameID: number;
  readonly InningNumber: number;
  readonly AwayTeamRuns?: number | null;
  readonly HomeTeamRuns?: number | null;
}

/** Best-of series metadata. */
export interface Series {
  readonly GameNumber: number;
  readonly HomeTeamWins: number;
  readonly AwayTeamWins: number;
  readonly MaxLength: number;
}

/** Game header bundled with the play-by-play payload. */
export interface Game {
  readonly GameID: number;
  readonly GlobalGameID: number;
  readonly HomeTeamID: number;
  readonly AwayTeamID: number;
  readonly GlobalHomeTeamID: number;
  readonly GlobalAwayTeamID: number;
  readonly Season: number;
  readonly SeasonType: number;
  readonly IsClosed: boolean;
  readonly HomeTeam?: string | null;
  readonly AwayTeam?: string | null;
  readonly HomeTeamRuns?: number | null;
  readonly AwayTeamRuns?: number | null;
  readonly HomeTeamHits?: number | null;
  readonly AwayTeamHits?: number | null;
  readonly HomeTeamErrors?: number | null;
  readonly AwayTeamErrors?: number | null;
  readonly Inning?: number | null;
  readonly InningHalf?: string | null;
  readonly InningDescription?: string | null;
  readonly Status?: string | null;
  readonly LastPlay?: string | null;
  readonly DateTime?: string | null;
  readonly DateTimeUTC?: string | null;
  readonly Day?: string | null;
  readonly Balls?: number | null;
  readonly Strikes?: number | null;
  readonly Outs?: number | null;
  readonly CurrentHitter?: string | null;
  readonly CurrentPitcher?: string | null;
  readonly RunnerOnFirst?: boolean | null;
  readonly RunnerOnSecond?: boolean | null;
  readonly RunnerOnThird?: boolean | null;
  readonly Innings?: readonly Inning[];
  readonly SeriesInfo?: Series;
}

/** Full play-by-play document returned by `GET /{format}/PlayByPlay/{gameid}`. */
export interface PlayByPlay {
  readonly Game?: Game;
  readonly Plays?: readonly Play[];
}

/** Parameters accepted by {@link OrchidClient.playByPlay}. */
export interface PlayByPlayParams {
  /** GameID of an MLB game, e.g. `14620` or `16905`. */
  gameid: string | number;
  /** Desired response format, defaults to `JSON`. */
  format?: ResponseFormat;
}

/** Parameters accepted by {@link OrchidClient.playByPlayDelta}. */
export interface PlayByPlayDeltaParams {
  /** Date of the game(s), e.g. `2017-JUL-31`. */
  date: string;
  /** Only plays changed in the last X minutes: `1`, `2` ... or `all`. */
  minutes: string | number;
  /** Desired response format, defaults to `JSON`. */
  format?: ResponseFormat;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Subscription key sent as the `Ocp-Apim-Subscription-Key` header. */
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

const DEFAULT_BASE_URL = "https://azure-api.sportsdata.io/v3/mlb/pbp";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Encode one path segment, rejecting traversal and separator injection. */
function pathSegment(value: string | number, name: string): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error(`Missing path parameter: ${name}`);
  }
  if (raw.includes("/") || raw.includes("\\") || raw.includes("..") || raw.includes("\0")) {
    throw new Error(`Invalid path parameter ${name}: ${raw}`);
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

function normalizeFormat(format: ResponseFormat | string | undefined): string {
  if (format === undefined) {
    return "JSON";
  }
  const upper = String(format).toUpperCase();
  if (upper !== "JSON" && upper !== "XML") {
    throw new Error(`Unsupported format: ${String(format)}`);
  }
  return upper;
}

/**
 * Typed client for the MLB v3 Play-by-Play API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.SPORTSDATA_KEY });
 * const pbp = await client.playByPlay({ gameid: 14620 });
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

  /** `GET /{format}/PlayByPlay/{gameid}` — full play-by-play for one game. */
  async playByPlay(params: PlayByPlayParams, options: RequestOptions = {}): Promise<PlayByPlay> {
    const format = normalizeFormat(params.format);
    const gameid = pathSegment(params.gameid, "gameid");
    return this.request<PlayByPlay>("GET", `/${format}/PlayByPlay/${gameid}`, options);
  }

  /** `GET /{format}/PlayByPlayDelta/{date}/{minutes}` — plays changed recently. */
  async playByPlayDelta(
    params: PlayByPlayDeltaParams,
    options: RequestOptions = {}
  ): Promise<PlayByPlay[]> {
    const format = normalizeFormat(params.format);
    const date = pathSegment(params.date, "date");
    const minutes = pathSegment(params.minutes, "minutes");
    return this.request<PlayByPlay[]>(
      "GET",
      `/${format}/PlayByPlayDelta/${date}/${minutes}`,
      options
    );
  }

  private async request<T>(method: string, path: string, options: RequestOptions): Promise<T> {
    const url = this.buildUrl(path);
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
        if (this.apiKey !== undefined) {
          headers.set("Ocp-Apim-Subscription-Key", sanitizeHeaderValue(this.apiKey));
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
