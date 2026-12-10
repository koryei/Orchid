/**
 * Zero-dependency TypeScript SDK for the Amadeus Flight Price Analysis API (v1).
 *
 * Uses only Web Standards: fetch, URL, Headers and AbortController.
 */

/** Loose JSON object shape used for free-form Amadeus payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Shape of one entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for {@link FlightPriceAnalysisClient}. */
export interface FlightPriceAnalysisClientConfig {
  baseUrl?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class FlightPriceAnalysisApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "FlightPriceAnalysisApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_BASE_URL = "https://test.api.amadeus.com/v1";

/** Media type served by the Amadeus analytics endpoints. */
export const AMADEUS_JSON = "application/vnd.amadeus+json";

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

function backoffMs(attempt: number, baseDelayMs: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? 0 : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return baseDelayMs * (attempt + 1);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Description of a particular point or place in physical space. */
export interface Location extends JsonObject {
  iataCode?: string;
}

/** One quartile ranking entry of a price metric. */
export type QuartileRanking = "MINIMUM" | "FIRST" | "MEDIUM" | "THIRD" | "MAXIMUM";

export interface PriceMetric extends JsonObject {
  amount?: string;
  quartileRanking?: QuartileRanking;
}

/** Transportation type of the analysed itinerary. */
export type TransportType = "FLIGHT";

/** Price metric returned for one itinerary. */
export interface ItineraryPriceMetric extends JsonObject {
  currencyCode?: string;
  departureDate?: string;
  destination?: Location;
  oneWay?: boolean;
  origin?: Location;
  priceMetrics?: PriceMetric[];
  transportType?: TransportType;
  type?: string;
}

/** Source of a warning or error. */
export interface WarningSource extends JsonObject {
  example?: string;
  parameter?: string;
  pointer?: string;
}

/** Non-fatal warning entry. */
export interface Warning extends JsonObject {
  code: number;
  title: string;
  detail?: string;
  source?: WarningSource;
}

/** Hypermedia links related to the returned object(s). */
export interface Links extends JsonObject {
  href?: string;
  methods?: Array<"GET" | "POST" | "PUT" | "PATCH" | "DELETE" | "OPTIONS">;
}

/** Metadata envelope of a collection response. */
export interface Meta extends JsonObject {
  count?: number;
  links?: Links;
}

/** Response of `GET /analytics/itinerary-price-metrics`. */
export interface ItineraryPriceMetricsResponse extends JsonObject {
  data?: ItineraryPriceMetric[];
  meta?: Meta;
  warnings?: Warning[];
}

/** One error definition returned on 4xx/5xx responses. */
export interface ErrorDefinition extends JsonObject {
  code?: number;
  detail?: string;
  source?: WarningSource;
  status?: number;
  title?: string;
}

/** Error envelope returned on 4xx/5xx responses. */
export interface ErrorResponse extends JsonObject {
  errors?: ErrorDefinition[];
}

/** Query parameters accepted by `GET /analytics/itinerary-price-metrics`. */
export interface ItineraryPriceMetricsParams {
  /** Airport code the traveler departs from (IATA, 3 letters). */
  originIataCode: string;
  /** Airport code the traveler is going to (IATA, 3 letters). */
  destinationIataCode: string;
  /** Departure date in ISO 8601 `YYYY-MM-DD` format. */
  departureDate: string;
  /** Preferred display currency (ISO 4217, 3 letters). Defaults to `EUR`. */
  currencyCode?: string;
  /** `true` for a one way trip, `false` for a round trip. Defaults to `false`. */
  oneWay?: boolean;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS = [
  {
    method: "GET",
    path: "/analytics/itinerary-price-metrics",
    operationId: "get-itinerary-price-metrics",
  },
] as const;

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

/**
 * Client for the Amadeus Flight Price Analysis API v1.
 *
 * All transport concerns (timeouts, abort signals, retry with backoff) live in
 * one place so each endpoint method stays a one-liner.
 */
export class FlightPriceAnalysisClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: FlightPriceAnalysisClientConfig = {}) {
    this.baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.defaultHeaders = {
      "Content-Type": "application/json",
      Accept: AMADEUS_JSON,
      ...config.headers,
    };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string, query?: Record<string, string | undefined>): string {
    const base = new URL(this.baseUrl);
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base.origin}${base.pathname.replace(/\/+$/, "")}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("Refusing to send a request to a foreign origin");
    }
    if (query !== undefined) {
      for (const [key, value] of Object.entries(query)) {
        if (value !== undefined) {
          url.searchParams.set(key, value);
        }
      }
    }
    return url.toString();
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, string | undefined>,
    options?: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      if (external?.aborted === true) {
        controller.abort();
      }
      try {
        const headers = new Headers(this.defaultHeaders);
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method,
          headers,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new FlightPriceAnalysisApiError(
          `HTTP ${response.status} for ${method} ${path}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof FlightPriceAnalysisApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, null));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    throw lastError;
  }

  /**
   * GET /analytics/itinerary-price-metrics
   *
   * Returns price metrics (minimum, first, medium, third and maximum quartile)
   * for a given origin, destination, departure date and trip type.
   */
  getItineraryPriceMetrics(
    params: ItineraryPriceMetricsParams,
    options?: RequestOptions
  ): Promise<ItineraryPriceMetricsResponse> {
    return this.request<ItineraryPriceMetricsResponse>(
      "GET",
      "/analytics/itinerary-price-metrics",
      {
        originIataCode: params.originIataCode,
        destinationIataCode: params.destinationIataCode,
        departureDate: params.departureDate,
        currencyCode: params.currencyCode,
        oneWay: params.oneWay === undefined ? undefined : String(params.oneWay),
      },
      options
    );
  }
}

/** Creates a client with the given configuration. */
export function createClient(
  config: FlightPriceAnalysisClientConfig = {}
): FlightPriceAnalysisClient {
  return new FlightPriceAnalysisClient(config);
}
