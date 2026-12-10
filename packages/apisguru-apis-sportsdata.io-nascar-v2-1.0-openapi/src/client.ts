/**
 * Zero-dependency TypeScript SDK for the SportsDataIO NASCAR v2 API
 * (`apisguru-apis-sportsdata.io-nascar-v2-1.0-openapi`).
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
  { method: "GET", path: "/{format}/DriverRaceProjections/{raceid}", operationId: "DriverRaceProjectionsEntryList" },
  { method: "GET", path: "/{format}/driver/{driverid}", operationId: "DriverDetails" },
  { method: "GET", path: "/{format}/drivers", operationId: "Drivers" },
  { method: "GET", path: "/{format}/raceresult/{raceid}", operationId: "RaceResults" },
  { method: "GET", path: "/{format}/races/{season}", operationId: "RacesSchedule" },
  { method: "GET", path: "/{format}/series", operationId: "Series" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Response serialization format accepted by every endpoint. */
export type ResponseFormat = "json" | "xml";

/** A NASCAR driver record. */
export interface Driver {
  readonly DriverID: number;
  readonly FirstName?: string | null;
  readonly LastName?: string | null;
  readonly Number?: number | null;
  readonly NumberDisplay?: string | null;
  readonly Team?: string | null;
  readonly Manufacturer?: string | null;
  readonly [key: string]: unknown;
}

/** A driver's result line for a single race. */
export interface DriverRace {
  readonly DriverID: number;
  readonly Season: number;
  readonly StatID: number;
  readonly RaceID?: number | null;
  readonly Name?: string | null;
  readonly FinalPosition?: number | null;
  readonly FantasyPoints?: number | null;
  readonly [key: string]: unknown;
}

/** A driver's projection line for a single race. */
export interface DriverRaceProjection {
  readonly DriverID: number;
  readonly Season: number;
  readonly StatID: number;
  readonly RaceID?: number | null;
  readonly Name?: string | null;
  readonly FinalPosition?: number | null;
  readonly FantasyPoints?: number | null;
  readonly [key: string]: unknown;
}

/** A NASCAR race on the schedule. */
export interface Race {
  readonly RaceID: number;
  readonly Season: number;
  readonly SeriesID: number;
  readonly Name?: string | null;
  readonly Track?: string | null;
  readonly Day?: string | null;
  readonly DateTime?: string | null;
  readonly Canceled: boolean;
  readonly IsInProgress: boolean;
  readonly IsOver: boolean;
  readonly [key: string]: unknown;
}

/** Full result payload for one race. */
export interface RaceResult {
  readonly DriverRaces?: readonly DriverRace[];
  readonly Race?: Race;
}

/** A NASCAR series. */
export interface Series {
  readonly SeriesID: number;
  readonly Name?: string | null;
}

/** Parameters accepted by {@link OrchidClient.driverRaceProjections} and {@link OrchidClient.raceResults}. */
export interface RaceIdParams {
  raceid: string;
}

/** Parameters accepted by {@link OrchidClient.driverDetails}. */
export interface DriverIdParams {
  driverid: string;
}

/** Parameters accepted by {@link OrchidClient.racesSchedule}. */
export interface SeasonParams {
  season: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Subscription key sent as the `Ocp-Apim-Subscription-Key` header. */
  apiKey?: string;
  /** Subscription key sent as the `key` query parameter instead of the header. */
  apiKeyQuery?: string;
  /** Response format applied when a method is called without one (default `json`). */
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
  /** Response format overriding the client default. */
  format?: ResponseFormat;
  /** Caller cancellation signal forwarded to the request. */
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

const DEFAULT_BASE_URL = "https://azure-api.sportsdata.io/nascar/v2";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathSegment(value: string, name: string): string {
  if (value.length === 0) {
    throw new Error(`Missing path parameter: ${name}`);
  }
  if (/[/\\\u0000-\u001f]/.test(value) || value === "." || value === "..") {
    throw new Error(`Invalid path parameter ${name}: ${value}`);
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
 * Typed client for the SportsDataIO NASCAR v2 API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.SUBSCRIPTION_KEY });
 * const drivers = await client.drivers();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly apiKeyQuery: string | undefined;
  private readonly format: ResponseFormat;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.apiKeyQuery = options.apiKeyQuery;
    this.format = options.format ?? "json";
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

  /** `GET /{format}/DriverRaceProjections/{raceid}` — driver race projections (entry list). */
  async driverRaceProjections(
    params: RaceIdParams,
    options: RequestOptions = {}
  ): Promise<DriverRaceProjection[]> {
    const raceid = sanitizePathSegment(params.raceid, "raceid");
    return this.request<DriverRaceProjection[]>("GET", this.path(options, "DriverRaceProjections", raceid), options);
  }

  /** `GET /{format}/driver/{driverid}` — details for a single driver. */
  async driverDetails(params: DriverIdParams, options: RequestOptions = {}): Promise<Driver> {
    const driverid = sanitizePathSegment(params.driverid, "driverid");
    return this.request<Driver>("GET", this.path(options, "driver", driverid), options);
  }

  /** `GET /{format}/drivers` — every driver. */
  drivers(options: RequestOptions = {}): Promise<Driver[]> {
    return this.request<Driver[]>("GET", this.path(options, "drivers"), options);
  }

  /** `GET /{format}/raceresult/{raceid}` — results for a race. */
  async raceResults(params: RaceIdParams, options: RequestOptions = {}): Promise<RaceResult> {
    const raceid = sanitizePathSegment(params.raceid, "raceid");
    return this.request<RaceResult>("GET", this.path(options, "raceresult", raceid), options);
  }

  /** `GET /{format}/races/{season}` — races / schedule for a season. */
  async racesSchedule(params: SeasonParams, options: RequestOptions = {}): Promise<Race[]> {
    const season = sanitizePathSegment(params.season, "season");
    return this.request<Race[]>("GET", this.path(options, "races", season), options);
  }

  /** `GET /{format}/series` — every series. */
  series(options: RequestOptions = {}): Promise<Series[]> {
    return this.request<Series[]>("GET", this.path(options, "series"), options);
  }

  private path(options: RequestOptions, ...segments: string[]): string {
    const format = options.format ?? this.format;
    return `/${format}/${segments.join("/")}`;
  }

  private async request<T>(method: string, path: string, options: RequestOptions): Promise<T> {
    const url = this.buildUrl(path, { key: this.apiKeyQuery });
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
        if (this.apiKey) {
          headers.set("Ocp-Apim-Subscription-Key", sanitizeHeaderValue(this.apiKey));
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
