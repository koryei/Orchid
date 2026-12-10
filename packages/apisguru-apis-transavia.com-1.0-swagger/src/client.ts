/**
 * Zero-dependency TypeScript SDK for the Transavia Airports API v2
 * (`apisguru-apis-transavia.com-1.0-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import { fillPath, optionalQuery, parseBody, type QueryValue } from "./http";

export type { QueryValue } from "./http";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/", operationId: "58d8bcb7a9e6240e200cff24" },
  { method: "GET", path: "/countrycode/{countryCode}", operationId: "58d8bcb8a9e6240e200cff26" },
  { method: "GET", path: "/nearest", operationId: "58d8bcb8a9e6240e200cff27" },
  { method: "GET", path: "/nearest/{id}", operationId: "58d8bcb8a9e6240e200cff28" },
  { method: "GET", path: "/{id}", operationId: "58d8bcb7a9e6240e200cff25" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Country of an airport. */
export interface Country {
  readonly code?: string;
  readonly name?: string;
}

/** WGS84 coordinates of an airport. */
export interface GeoCoordinates {
  readonly latitude?: number;
  readonly longitude?: number;
}

/** Hypermedia link to a related resource. */
export interface Link {
  readonly href?: string;
}

/** Airport as returned by the list endpoints. */
export interface AirportDto {
  readonly city?: string;
  readonly country?: Country;
  readonly geoCoordinates?: GeoCoordinates;
  readonly id?: string;
  readonly name?: string;
  readonly self?: Link;
}

/** Airport including the distance to the reference point. */
export interface NearestAirportDto {
  readonly city?: string;
  readonly country?: Country;
  readonly distanceInKm?: number;
  readonly geoCoordinates?: GeoCoordinates;
  readonly id?: string;
  readonly name?: string;
  readonly self?: Link;
}

/** Full airport record returned by `GET /{id}`. */
export interface AirportDetailsDto {
  readonly city?: string;
  readonly country?: Country;
  readonly geoCoordinates?: GeoCoordinates;
  readonly id?: string;
  readonly inboundRoutes?: Link;
  readonly name?: string;
  readonly outboundRoutes?: Link;
}

/** 400 payload returned for invalid parameters. */
export interface BadRequestResponse {
  readonly errorMessages?: readonly string[];
}

/** 500 payload returned when the upstream service fails. */
export interface InternalServerErrorResponse {
  readonly errorMessage?: string;
  readonly referenceId?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Value sent in the `apikey` header. */
  apiKey?: string;
  /** Value sent as the `subscription-key` query parameter. */
  subscriptionKey?: string;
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

/** Parameters of `GET /countrycode/{countryCode}`. */
export interface CountryCodeParams {
  /** Comma-separated list of 2-character ISO 3166-1 country codes (max 3). */
  countryCode: string;
}

/** Parameters of `GET /nearest`. */
export interface NearestByCoordinatesParams {
  /** Latitude in decimals (-90 .. 90). */
  latitude?: string | number;
  /** Longitude in decimals (-180 .. 180). */
  longitude?: string | number;
  /** Maximum distance in kilometers (1 .. 500). */
  maxDistanceInKm?: string | number;
  /** Maximum number of results, 0 or more. */
  limit?: string | number;
}

/** Parameters of `GET /nearest/{id}`. */
export interface NearestByIdParams {
  /** Airport IATA code to search around. */
  id: string;
  /** Maximum distance in kilometers (1 .. 500). */
  maxDistanceInKm?: string | number;
  /** Maximum number of results, 0 or more. */
  limit?: string | number;
}

/** Parameters of `GET /{id}`. */
export interface AirportByIdParams {
  /** 3-character IATA airport code. */
  id: string;
}

/** Error thrown for non-2xx responses. */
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

const DEFAULT_BASE_URL = "https://api.transavia.com/v2/airports";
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

/**
 * Typed client for the Transavia Airports API v2.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.API_KEY });
 * const airports = await client.listAirports();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly subscriptionKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.subscriptionKey = options.subscriptionKey;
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

  /** `GET /` — every airport known to the service. */
  async listAirports(options: RequestOptions = {}): Promise<AirportDto[]> {
    return this.request<AirportDto[]>("GET", "/", {}, options);
  }

  /** `GET /countrycode/{countryCode}` — airports of one or more country codes. */
  async listAirportsByCountryCode(
    params: CountryCodeParams,
    options: RequestOptions = {}
  ): Promise<AirportDto[]> {
    const path = fillPath("/countrycode/{countryCode}", { countryCode: params.countryCode });
    return this.request<AirportDto[]>("GET", path, {}, options);
  }

  /** `GET /nearest` — nearest airports to a latitude/longitude pair. */
  async findNearestAirports(
    params: NearestByCoordinatesParams = {},
    options: RequestOptions = {}
  ): Promise<NearestAirportDto[]> {
    const query = optionalQuery({
      latitude: params.latitude,
      longitude: params.longitude,
      maxDistanceInKm: params.maxDistanceInKm,
      limit: params.limit,
    });
    return this.request<NearestAirportDto[]>("GET", "/nearest", query, options);
  }

  /** `GET /nearest/{id}` — nearest airports to a given airport IATA code. */
  async findNearestAirportsById(
    params: NearestByIdParams,
    options: RequestOptions = {}
  ): Promise<NearestAirportDto[]> {
    const path = fillPath("/nearest/{id}", { id: params.id });
    const query = optionalQuery({
      maxDistanceInKm: params.maxDistanceInKm,
      limit: params.limit,
    });
    return this.request<NearestAirportDto[]>("GET", path, query, options);
  }

  /** `GET /{id}` — full details of a single airport by IATA code. */
  async getAirport(params: AirportByIdParams, options: RequestOptions = {}): Promise<AirportDetailsDto> {
    const path = fillPath("/{id}", { id: params.id });
    return this.request<AirportDetailsDto>("GET", path, {}, options);
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<T> {
    const merged = { ...query };
    if (this.subscriptionKey !== undefined && this.subscriptionKey.length > 0) {
      merged["subscription-key"] = this.subscriptionKey;
    }
    const url = this.buildUrl(path, merged);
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
        if (this.apiKey !== undefined && this.apiKey.length > 0) {
          headers.set("apikey", sanitizeHeaderValue(this.apiKey));
        }
        headers.set("Accept", "application/json");

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const parsed = parseBody(await response.text());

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
