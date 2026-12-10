/**
 * Zero-dependency TypeScript SDK for the Amadeus Flight Most Booked Destinations API.
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export type SortOrder = "analytics.flights.score" | "analytics.travelers.score";

export interface Flights {
  score?: number;
}

export interface Travelers {
  score?: number;
}

export interface Analytics {
  flights?: Flights;
  travelers?: Travelers;
}

export interface AirTraffic {
  analytics?: Analytics;
  destination?: string;
  subType?: string;
  type?: string;
}

export interface CollectionLinks {
  first?: string;
  last?: string;
  next?: string;
  previous?: string;
  self?: string;
  up?: string;
}

export interface CollectionMeta {
  count?: number;
  links?: CollectionLinks;
}

export interface IssueSource {
  example?: string;
  parameter?: string;
  pointer?: string;
}

export interface Issue {
  code?: number;
  detail?: string;
  source?: IssueSource;
  status?: number;
  title?: string;
}

export interface ErrorPayload {
  errors: Issue[];
}

export interface AirTrafficReport {
  data: AirTraffic[];
  meta?: CollectionMeta;
  warnings?: Issue[];
}

export interface GetAirTrafficParams {
  originCityCode: string;
  period: string;
  max?: number;
  fields?: string;
  pageLimit?: number;
  pageOffset?: number;
  sort?: SortOrder;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  accessToken?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
}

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

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: "/travel/analytics/air-traffic/booked", operationId: "getAirTraffic" },
];

const DEFAULT_BASE_URL = "https://test.api.amadeus.com/v1";

const IATA_CITY_PATTERN = /^[A-Za-z]{3}$/;

const PERIOD_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/;

const MAX_DESTINATIONS = 50;

const MIN_DESTINATIONS = 1;

function assertSafeBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

function buildUrl(baseUrl: string, path: string, query: Record<string, string | undefined>): string {
  const base = assertSafeBaseUrl(baseUrl);
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== "") {
      url.searchParams.set(key, value);
    }
  }
  return url.toString();
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class FlightMostBookedDestinationsClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = { Accept: "application/vnd.amadeus+json", ...(options.headers ?? {}) };
    if (options.accessToken) {
      this.headers.Authorization = `Bearer ${options.accessToken}`;
    }
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  private async request<T>(method: string, path: string, query: Record<string, string | undefined>): Promise<T> {
    const url = buildUrl(this.baseUrl, path, query);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const text = await response.text();
        let parsed: unknown = undefined;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return parsed as T;
        }
        const retryable =
          response.status === 429 ||
          response.status === 502 ||
          response.status === 503 ||
          response.status === 504;
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError && error.status < 500 && error.status !== 429) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError;
  }

  /**
   * Returns a list of air traffic reports ranking the most booked destinations
   * for a given origin city and travel period (GET /travel/analytics/air-traffic/booked).
   */
  async getAirTraffic(params: GetAirTrafficParams): Promise<AirTrafficReport> {
    if (!params.originCityCode) {
      throw new Error("originCityCode is required");
    }
    if (!IATA_CITY_PATTERN.test(params.originCityCode)) {
      throw new Error("originCityCode must be a 3 letter IATA city code");
    }
    if (!params.period) {
      throw new Error("period is required");
    }
    if (!PERIOD_PATTERN.test(params.period)) {
      throw new Error("period must use the YYYY-MM format");
    }
    if (params.max !== undefined) {
      if (!Number.isInteger(params.max) || params.max < MIN_DESTINATIONS || params.max > MAX_DESTINATIONS) {
        throw new Error(`max must be an integer between ${MIN_DESTINATIONS} and ${MAX_DESTINATIONS}`);
      }
    }
    if (params.pageLimit !== undefined && (!Number.isInteger(params.pageLimit) || params.pageLimit < 0)) {
      throw new Error("pageLimit must be a non-negative integer");
    }
    if (params.pageOffset !== undefined && (!Number.isInteger(params.pageOffset) || params.pageOffset < 0)) {
      throw new Error("pageOffset must be a non-negative integer");
    }
    return this.request<AirTrafficReport>("GET", "/travel/analytics/air-traffic/booked", {
      originCityCode: params.originCityCode.toUpperCase(),
      period: params.period,
      max: params.max === undefined ? undefined : String(params.max),
      fields: params.fields,
      "page[limit]": params.pageLimit === undefined ? undefined : String(params.pageLimit),
      "page[offset]": params.pageOffset === undefined ? undefined : String(params.pageOffset),
      sort: params.sort,
    });
  }
}

export function createClient(options: ClientOptions = {}): FlightMostBookedDestinationsClient {
  return new FlightMostBookedDestinationsClient(options);
}
