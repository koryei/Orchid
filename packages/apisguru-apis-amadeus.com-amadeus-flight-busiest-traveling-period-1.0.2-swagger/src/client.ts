/**
 * Zero-dependency TypeScript SDK for the Amadeus Flight Busiest Traveling Period API
 * (`apisguru-apis-amadeus.com-amadeus-flight-busiest-traveling-period-1.0.2-swagger`).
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
  { method: "GET", path: "/travel/analytics/air-traffic/busiest-period", operationId: "getAirTraffic" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Whether statistics describe travelers arriving to or departing from the city. */
export type TrafficDirection = "ARRIVING" | "DEPARTING";

/** Approximate traveler volume ranking for one period. */
export interface Travelers {
  /** Approximate score for ranking purposes based on the number of travelers. */
  readonly score?: number;
}

/** Analytics block of one air-traffic report. */
export interface Analytics {
  readonly travelers?: Travelers;
}

/** One monthly air-traffic report. */
export interface AirTraffic {
  readonly analytics?: Analytics;
  /** Time period following the ISO 8601 standard, e.g. `2017-01`. */
  readonly period?: string;
  readonly type?: string;
}

/** Pagination / navigation links of a collection. */
export interface CollectionLinks {
  readonly first?: string;
  readonly last?: string;
  readonly next?: string;
  readonly previous?: string;
  readonly self?: string;
  readonly up?: string;
}

/** Collection envelope metadata. */
export interface CollectionMeta {
  readonly count?: number;
  readonly links?: CollectionLinks;
}

/** Source reference of an API issue. */
export interface IssueSource {
  readonly example?: string;
  readonly parameter?: string;
  readonly pointer?: string;
}

/** An error or warning reported by the API. */
export interface Issue {
  readonly code?: number;
  readonly detail?: string;
  readonly source?: IssueSource;
  readonly status?: number;
  readonly title?: string;
}

/** Successful `GET /travel/analytics/air-traffic/busiest-period` payload. */
export interface AirTrafficResponse {
  readonly data: readonly AirTraffic[];
  readonly meta?: CollectionMeta;
  readonly warnings?: readonly Issue[];
}

/** Error payload shared by the 400 and 500 responses. */
export interface AirTrafficErrorResponse {
  readonly errors: readonly Issue[];
}

/** Parameters accepted by {@link OrchidClient.getAirTraffic}. */
export interface BusiestPeriodParams {
  /** Three-letter city code following the IATA standard, e.g. `MAD` or `BOS`. */
  cityCode: string;
  /** Year of the statistics following ISO 8601, e.g. `2017` or `"2017"`. */
  period: string | number;
  /** `ARRIVING` (default) for travelers coming to the city, `DEPARTING` for travelers leaving it. */
  direction?: TrafficDirection;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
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

const DEFAULT_BASE_URL = "https://test.api.amadeus.com/v1";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const CITY_CODE_PATTERN = /^[A-Za-z]{3}$/;
const PERIOD_PATTERN = /^\d{4}$/;
const DIRECTIONS: ReadonlySet<string> = new Set(["ARRIVING", "DEPARTING"]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function assertCityCode(cityCode: string): string {
  if (!CITY_CODE_PATTERN.test(cityCode)) {
    throw new Error(`Invalid cityCode "${cityCode}": expected a three-letter IATA city code such as MAD`);
  }
  return cityCode;
}

function assertPeriod(period: string | number): string {
  const value = String(period);
  if (!PERIOD_PATTERN.test(value)) {
    throw new Error(`Invalid period "${value}": expected a four-digit ISO 8601 year such as 2017`);
  }
  return value;
}

function assertDirection(direction: string): TrafficDirection {
  if (!DIRECTIONS.has(direction)) {
    throw new Error(`Invalid direction "${direction}": expected ARRIVING or DEPARTING`);
  }
  return direction === "DEPARTING" ? "DEPARTING" : "ARRIVING";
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
 * Typed client for the Amadeus Flight Busiest Traveling Period API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AMADEUS_TOKEN });
 * const report = await client.getAirTraffic({ cityCode: "MAD", period: 2017, direction: "ARRIVING" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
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

  /**
   * `GET /travel/analytics/air-traffic/busiest-period` — monthly air-traffic
   * reports ranking the busiest traveling periods for a city and year.
   */
  async getAirTraffic(
    params: BusiestPeriodParams,
    options: RequestOptions = {}
  ): Promise<AirTrafficResponse> {
    const cityCode = assertCityCode(params.cityCode);
    const period = assertPeriod(params.period);
    const direction =
      params.direction === undefined ? undefined : assertDirection(params.direction);
    return this.request<AirTrafficResponse>(
      "GET",
      "/travel/analytics/air-traffic/busiest-period",
      { cityCode, period, direction },
      options
    );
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
        headers.set("Accept", "application/vnd.amadeus+json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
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
