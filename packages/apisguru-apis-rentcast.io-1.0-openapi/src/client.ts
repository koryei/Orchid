/**
 * Zero-dependency TypeScript SDK for the RentCast API
 * (`apisguru-apis-rentcast.io-1.0-openapi`).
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
  { method: "GET", path: "/avm/rent/long-term", operationId: "rent-estimate-long-term" },
  { method: "GET", path: "/avm/value", operationId: "value-estimate" },
  { method: "GET", path: "/listings/rental/long-term", operationId: "rental-listings-long-term" },
  { method: "GET", path: "/listings/rental/long-term/{id}", operationId: "rental-listing-long-term-by-id" },
  { method: "GET", path: "/listings/sale", operationId: "sale-listings" },
  { method: "GET", path: "/listings/sale/{id}", operationId: "sale-listing-by-id" },
  { method: "GET", path: "/markets", operationId: "market-statistics" },
  { method: "GET", path: "/properties", operationId: "property-records" },
  { method: "GET", path: "/properties/random", operationId: "property-records-random" },
  { method: "GET", path: "/properties/{id}", operationId: "property-record-by-id" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional API key sent in the `X-Api-Key` header. */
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

/** Shared query parameters of the AVM estimate operations. */
export interface EstimateParams {
  address?: string;
  latitude?: number;
  longitude?: number;
  propertyType?: string;
  bedrooms?: number;
  bathrooms?: number;
  squareFootage?: number;
  maxRadius?: number;
  daysOld?: number;
  compCount?: number;
}

/** Query parameters of the rental long-term listings search. */
export interface RentalListingsParams {
  address?: string;
  city?: string;
  state?: string;
  zipCode?: string;
  latitude?: number;
  longitude?: number;
  radius?: number;
  propertyType?: string;
  bedrooms?: number;
  bathrooms?: number;
  status?: string;
  daysOld?: number;
  limit?: number;
  offset?: number;
}

/** Query parameters of the sale listings search. */
export interface SaleListingsParams extends RentalListingsParams {}

/** Query parameters of the property records search. */
export interface PropertyRecordsParams {
  address?: string;
  city?: string;
  state?: string;
  zipCode?: string;
  latitude?: number;
  longitude?: number;
  radius?: number;
  propertyType?: string;
  bedrooms?: number;
  bathrooms?: number;
  limit?: number;
  offset?: number;
}

/** Query parameters of the market statistics operation. */
export interface MarketStatisticsParams {
  zipCode: string;
  historyRange?: number;
}

const DEFAULT_BASE_URL = "https://api.rentcast.io/v1";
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
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

function encodePathSegment(value: string): string {
  if (value.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  return encodeURIComponent(value);
}

function toQuery(params: object): Record<string, QueryValue> {
  const out: Record<string, QueryValue> = {};
  for (const [key, value] of Object.entries(params)) {
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      out[key] = value;
    }
  }
  return out;
}

/**
 * Typed client for the RentCast API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.RENTCAST_API_KEY });
 * const estimate = await client.getValueEstimate({ address: "5500 Grand Lake Drive, San Antonio, TX, 78244" });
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

  /** `GET /avm/rent/long-term` — rent estimate and comparable properties. */
  async getRentEstimate(params: EstimateParams = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/avm/rent/long-term", toQuery(params), options);
  }

  /** `GET /avm/value` — property value estimate and comparable properties. */
  async getValueEstimate(params: EstimateParams = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/avm/value", toQuery(params), options);
  }

  /** `GET /listings/rental/long-term` — search long-term rental listings. */
  async getRentalListings(
    params: RentalListingsParams = {},
    options: RequestOptions = {}
  ): Promise<unknown[]> {
    return this.request<unknown[]>("GET", "/listings/rental/long-term", toQuery(params), options);
  }

  /** `GET /listings/rental/long-term/{id}` — single rental listing by id. */
  async getRentalListing(id: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", `/listings/rental/long-term/${encodePathSegment(id)}`, {}, options);
  }

  /** `GET /listings/sale` — search sale listings. */
  async getSaleListings(params: SaleListingsParams = {}, options: RequestOptions = {}): Promise<unknown[]> {
    return this.request<unknown[]>("GET", "/listings/sale", toQuery(params), options);
  }

  /** `GET /listings/sale/{id}` — single sale listing by id. */
  async getSaleListing(id: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", `/listings/sale/${encodePathSegment(id)}`, {}, options);
  }

  /** `GET /markets` — aggregate market statistics for a zip code. */
  async getMarketStatistics(
    params: MarketStatisticsParams,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request("GET", "/markets", toQuery(params), options);
  }

  /** `GET /properties` — search property records. */
  async getProperties(
    params: PropertyRecordsParams = {},
    options: RequestOptions = {}
  ): Promise<unknown[]> {
    return this.request<unknown[]>("GET", "/properties", toQuery(params), options);
  }

  /** `GET /properties/random` — random property records. */
  async getRandomProperties(limit?: number, options: RequestOptions = {}): Promise<unknown[]> {
    return this.request<unknown[]>("GET", "/properties/random", toQuery({ limit }), options);
  }

  /** `GET /properties/{id}` — single property record by id. */
  async getProperty(id: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", `/properties/${encodePathSegment(id)}`, {}, options);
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
        if (this.apiKey) {
          headers.set("X-Api-Key", sanitizeHeaderValue(this.apiKey));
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
