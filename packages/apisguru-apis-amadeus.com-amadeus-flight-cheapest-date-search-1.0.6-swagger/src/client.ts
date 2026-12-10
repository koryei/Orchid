/**
 * Zero-dependency TypeScript SDK for the Amadeus Flight Cheapest Date Search API.
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export type ViewBy = "DATE" | "DURATION" | "WEEK";

export interface Price {
  total?: string;
}

export interface FlightDateLinks {
  flightDestinations?: string;
  flightOffers?: string;
}

export interface FlightDate {
  departureDate?: string;
  destination?: string;
  links?: FlightDateLinks;
  origin?: string;
  price?: Price;
  returnDate?: string;
  type?: string;
}

export interface CurrencyDictionary {
  [currency: string]: string;
}

export interface LocationDictionary {
  [location: string]: string;
}

export interface Dictionaries {
  currencies?: CurrencyDictionary;
  locations?: LocationDictionary;
}

export interface Defaults {
  departureDate?: string;
  duration?: string;
  nonStop?: boolean;
  oneWay?: boolean;
  viewBy?: ViewBy;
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
  defaults?: Defaults;
}

export interface FlightDates {
  data?: FlightDate[];
  dictionaries?: Dictionaries;
  meta?: CollectionMeta;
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

export interface FlightDatesParams {
  origin: string;
  destination: string;
  departureDate?: string;
  oneWay?: boolean;
  duration?: string;
  nonStop?: boolean;
  maxPrice?: number;
  viewBy?: ViewBy;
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
  { method: "GET", path: "/shopping/flight-dates", operationId: "getFlightDates" },
];

const DEFAULT_BASE_URL = "https://test.api.amadeus.com/v1";

const IATA_CODE_PATTERN = /^[A-Z]{3}$/;
const VIEW_BY_VALUES: readonly ViewBy[] = ["DATE", "DURATION", "WEEK"];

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

function requireIataCode(value: string, name: string): string {
  if (!value) {
    throw new Error(`${name} is required`);
  }
  if (!IATA_CODE_PATTERN.test(value)) {
    throw new Error(`${name} must be a 3 letter IATA code`);
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class FlightCheapestDateSearchClient {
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
   * Finds the cheapest flight dates from an origin to a destination
   * (GET /shopping/flight-dates).
   */
  async getFlightDates(params: FlightDatesParams): Promise<FlightDates> {
    const origin = requireIataCode(params.origin, "origin");
    const destination = requireIataCode(params.destination, "destination");

    if (params.maxPrice !== undefined) {
      if (!Number.isInteger(params.maxPrice) || params.maxPrice < 0) {
        throw new Error("maxPrice must be a positive integer without decimals");
      }
    }
    if (params.viewBy !== undefined && !VIEW_BY_VALUES.includes(params.viewBy)) {
      throw new Error(`viewBy must be one of ${VIEW_BY_VALUES.join(", ")}`);
    }
    if (params.oneWay === true && params.duration !== undefined) {
      throw new Error("duration must not be set when oneWay is true");
    }

    return this.request<FlightDates>("GET", "/shopping/flight-dates", {
      origin,
      destination,
      departureDate: params.departureDate,
      oneWay: params.oneWay === undefined ? undefined : String(params.oneWay),
      duration: params.duration,
      nonStop: params.nonStop === undefined ? undefined : String(params.nonStop),
      maxPrice: params.maxPrice === undefined ? undefined : String(params.maxPrice),
      viewBy: params.viewBy,
    });
  }
}

export function createClient(options: ClientOptions = {}): FlightCheapestDateSearchClient {
  return new FlightCheapestDateSearchClient(options);
}
