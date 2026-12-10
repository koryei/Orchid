/**
 * Zero-dependency TypeScript SDK for the Amadeus Flight Inspiration Search API.
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export type ViewBy = "COUNTRY" | "DATE" | "DESTINATION" | "DURATION" | "WEEK";

export interface FlightDestinationLinks {
  flightDates?: string;
  flightOffers?: string;
}

export interface Price {
  total?: string;
}

export interface FlightDestination {
  departureDate?: string;
  destination?: string;
  links?: FlightDestinationLinks;
  origin?: string;
  price?: Price;
  returnDate?: string;
  type?: string;
}

export interface LocationValue {
  detailedName?: string;
  subType?: "AIRPORT" | "CITY";
}

export type CurrencyDictionary = Record<string, string>;

export type LocationDictionary = Record<string, LocationValue>;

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

export interface Links {
  self?: string;
}

export interface Meta {
  currency?: string;
  defaults?: Defaults;
  links?: Links;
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

export interface FlightDestinations {
  data?: FlightDestination[];
  dictionaries?: Dictionaries;
  meta?: Meta;
  warnings?: Issue[];
}

export interface FlightDestinationsParams {
  origin: string;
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
  { method: "GET", path: "/shopping/flight-destinations", operationId: "getFlightDestinations" },
];

const DEFAULT_BASE_URL = "https://test.api.amadeus.com/v1";

const ORIGIN_PATTERN = /^[A-Z]{3}$/;

const VIEW_BY_VALUES: readonly ViewBy[] = ["COUNTRY", "DATE", "DESTINATION", "DURATION", "WEEK"];

const DATE_RANGE_PATTERN = /^\d{4}-\d{2}-\d{2}(,\d{4}-\d{2}-\d{2})?$/;

const DURATION_RANGE_PATTERN = /^\d{1,2}(,\d{1,2})?$/;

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

function toBoolParam(value: boolean | undefined): string | undefined {
  return value === undefined ? undefined : value ? "true" : "false";
}

export class FlightInspirationSearchClient {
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
   * Find the cheapest destinations where you can fly to
   * (GET /shopping/flight-destinations).
   */
  async getFlightDestinations(params: FlightDestinationsParams): Promise<FlightDestinations> {
    if (!params.origin) {
      throw new Error("origin is required");
    }
    if (!ORIGIN_PATTERN.test(params.origin)) {
      throw new Error("origin must be a 3-letter uppercase IATA code");
    }
    if (params.departureDate !== undefined && !DATE_RANGE_PATTERN.test(params.departureDate)) {
      throw new Error("departureDate must be YYYY-MM-DD or YYYY-MM-DD,YYYY-MM-DD");
    }
    if (params.duration !== undefined) {
      if (!DURATION_RANGE_PATTERN.test(params.duration)) {
        throw new Error("duration must be a number or an inclusive range such as 2,8");
      }
      const bounds = params.duration.split(",").map(Number);
      for (const bound of bounds) {
        if (bound < 1 || bound > 15) {
          throw new Error("duration bounds must be between 1 and 15 days");
        }
      }
      if (params.oneWay === true) {
        throw new Error("duration must not be set when oneWay is true");
      }
    }
    if (params.maxPrice !== undefined) {
      if (!Number.isInteger(params.maxPrice) || params.maxPrice < 0) {
        throw new Error("maxPrice must be a positive integer without decimals");
      }
    }
    if (params.viewBy !== undefined && !VIEW_BY_VALUES.includes(params.viewBy)) {
      throw new Error(`viewBy must be one of ${VIEW_BY_VALUES.join(", ")}`);
    }
    return this.request<FlightDestinations>("GET", "/shopping/flight-destinations", {
      origin: params.origin,
      departureDate: params.departureDate,
      oneWay: toBoolParam(params.oneWay),
      duration: params.duration,
      nonStop: toBoolParam(params.nonStop),
      maxPrice: params.maxPrice === undefined ? undefined : String(params.maxPrice),
      viewBy: params.viewBy,
    });
  }
}

export function createClient(options: ClientOptions = {}): FlightInspirationSearchClient {
  return new FlightInspirationSearchClient(options);
}
