/**
 * Zero-dependency TypeScript SDK for the Refuge Restrooms API
 * (`apisguru-apis-refugerestrooms.org-0.0.1-swagger`).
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
  { method: "GET", path: "/v1/restrooms", operationId: "getV1Restrooms" },
  { method: "GET", path: "/v1/restrooms/by_date", operationId: "getV1RestroomsByDate" },
  { method: "GET", path: "/v1/restrooms/by_location", operationId: "getV1RestroomsByLocation" },
  { method: "GET", path: "/v1/restrooms/search", operationId: "getV1RestroomsSearch" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A restroom record returned by the Refuge API. */
export interface Restroom {
  readonly id: number;
  readonly name: string;
  readonly street: string;
  readonly city: string;
  readonly state: string;
  readonly accessible: boolean;
  readonly unisex: boolean;
  readonly directions: string;
  readonly comment: string;
  readonly latitude: number;
  readonly longitude: number;
  readonly updated_at: string;
  readonly created_at: string;
}

/** Pagination and filtering parameters shared by every list endpoint. */
export interface PageParams {
  /** Page offset to fetch (OpenAPI default 1). */
  page?: number;
  /** Number of results per page (OpenAPI default 10). */
  perPage?: number;
  /** Pad a number of results (OpenAPI default 0). */
  offset?: number;
  /** Only return restrooms that are ADA accessible. */
  ada?: boolean;
  /** Only return restrooms that are unisex. */
  unisex?: boolean;
}

/** Parameters accepted by {@link OrchidClient.getRestrooms}. */
export interface RestroomsParams extends PageParams {}

/** Parameters accepted by {@link OrchidClient.getRestroomsByDate}. */
export interface RestroomsByDateParams extends PageParams {
  /** Return restroom records updated (rather than created) since given date. */
  updated?: boolean;
  /** Day of the reference date (required). */
  day: number;
  /** Month of the reference date (required). */
  month: number;
  /** Year of the reference date (required). */
  year: number;
}

/** Parameters accepted by {@link OrchidClient.getRestroomsByLocation}. */
export interface RestroomsByLocationParams extends PageParams {
  /** Latitude of the search point (required). */
  lat: number;
  /** Longitude of the search point (required). */
  lng: number;
}

/** Parameters accepted by {@link OrchidClient.searchRestrooms}. */
export interface RestroomsSearchParams extends PageParams {
  /** Full-text search query (required). */
  query: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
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

const DEFAULT_BASE_URL = "https://www.refugerestrooms.org/api";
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

/** Translate camelCase parameters into the snake_case query names of the API. */
function toQuery(params: Record<string, QueryValue>, names: Record<string, string>): Record<string, QueryValue> {
  const query: Record<string, QueryValue> = {};
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined) {
      continue;
    }
    query[names[key] ?? key] = value;
  }
  return query;
}

const PAGE_NAMES: Record<string, string> = { perPage: "per_page" };

/**
 * Typed client for the Refuge Restrooms API.
 *
 * @example
 * const client = new OrchidClient();
 * const restrooms = await client.getRestrooms({ perPage: 5, unisex: true });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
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

  /** `GET /v1/restrooms` — all restroom records ordered by date descending. */
  async getRestrooms(params: RestroomsParams = {}, options: RequestOptions = {}): Promise<Restroom[]> {
    return this.request<Restroom[]>("GET", "/v1/restrooms", toQuery({ ...params }, PAGE_NAMES), options);
  }

  /** `GET /v1/restrooms/by_date` — records updated or created on/after a date. */
  async getRestroomsByDate(params: RestroomsByDateParams, options: RequestOptions = {}): Promise<Restroom[]> {
    return this.request<Restroom[]>("GET", "/v1/restrooms/by_date", toQuery({ ...params }, PAGE_NAMES), options);
  }

  /** `GET /v1/restrooms/by_location` — records near a latitude/longitude. */
  async getRestroomsByLocation(
    params: RestroomsByLocationParams,
    options: RequestOptions = {}
  ): Promise<Restroom[]> {
    return this.request<Restroom[]>("GET", "/v1/restrooms/by_location", toQuery({ ...params }, PAGE_NAMES), options);
  }

  /** `GET /v1/restrooms/search` — full-text search of restroom records. */
  async searchRestrooms(params: RestroomsSearchParams, options: RequestOptions = {}): Promise<Restroom[]> {
    return this.request<Restroom[]>("GET", "/v1/restrooms/search", toQuery({ ...params }, PAGE_NAMES), options);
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
