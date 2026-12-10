/**
 * Zero-dependency TypeScript SDK for the OpenUV Global Real-Time UV Index
 * Forecast API (`apisguru-apis-openuv.io-v1-openapi`).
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
  { method: "GET", path: "/forecast", operationId: "get_forecast" },
  { method: "GET", path: "/protection", operationId: "get_protection" },
  { method: "GET", path: "/uv", operationId: "get_uv_index" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** One hourly UV forecast entry returned by `GET /forecast`. */
export interface ForecastEntry {
  readonly uv: number;
  readonly uv_time: string;
}

/** Daily protection window returned by `GET /protection`. */
export interface ProtectionResult {
  readonly ozone: number;
  readonly ozone_time: string;
  readonly uv: number;
  readonly uv_max: number;
  readonly uv_max_time: string;
  readonly uv_time: string;
}

/** Real-time UV index result returned by `GET /uv`. */
export interface UvIndexResult {
  readonly from_time: string;
  readonly from_uv: number;
  readonly to_time: string;
  readonly to_uv: number;
}

/** Location parameters shared by every OpenUV operation. */
export interface LocationParams {
  /** latitude, from -90.00 to 90.00 */
  lat: number;
  /** longitude, from -180.00 to 180.00 */
  lng: number;
  /** Altitude in meters, from 0 to 10000m (0m by default). */
  alt?: number;
  /** Ozone in du (Dobson Units), from 100 to 550du. */
  ozone?: number;
  /** Per-call API key overriding the client key. */
  apiKey?: string;
}

/** Parameters accepted by {@link OrchidClient.getForecast} and `getUvIndex`. */
export interface UvQueryParams extends LocationParams {
  /** UTC datetime in ISO-8601 format, now by default. */
  dt?: string;
}

/** Parameters accepted by {@link OrchidClient.getProtection}. */
export interface ProtectionParams extends LocationParams {
  /** UV Index from value for protection datetime lookup (0 to 40). */
  from: number;
  /** UV Index to value for protection datetime lookup (0 to 40). */
  to: number;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** API key sent in the `x-access-token` header. */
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

const DEFAULT_BASE_URL = "https://api.openuv.io/api/v1";
const ACCESS_TOKEN_HEADER = "x-access-token";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePath(path: string): string {
  const relative = path.startsWith("/") ? path : `/${path}`;
  if (relative.startsWith("//") || relative.includes("..") || relative.includes("\\")) {
    throw new Error("Invalid endpoint path (traversal blocked)");
  }
  return relative;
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

function toQuery(params: object): Record<string, QueryValue> {
  const out: Record<string, QueryValue> = {};
  const entries = Object.entries(params as Record<string, unknown>);
  for (const [key, value] of entries) {
    if (value === undefined || value === null || key === "apiKey") {
      continue;
    }
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      out[key] = value;
    }
  }
  return out;
}

/**
 * Typed client for the OpenUV API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.OPENUV_KEY });
 * const uv = await client.getUvIndex({ lat: 78.67, lng: 115.67 });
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
    const relative = sanitizePath(path);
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

  /** `GET /forecast` — hourly UV Index forecast by location and date. */
  async getForecast(params: UvQueryParams, options: RequestOptions = {}): Promise<ForecastEntry[]> {
    return this.request<ForecastEntry[]>("GET", "/forecast", toQuery(params), options, params.apiKey);
  }

  /** `GET /protection` — daily protection time by location and UV Index range. */
  async getProtection(
    params: ProtectionParams,
    options: RequestOptions = {}
  ): Promise<ProtectionResult> {
    return this.request<ProtectionResult>(
      "GET",
      "/protection",
      toQuery(params),
      options,
      params.apiKey
    );
  }

  /** `GET /uv` — real-time UV Index by location. */
  async getUvIndex(params: UvQueryParams, options: RequestOptions = {}): Promise<UvIndexResult> {
    return this.request<UvIndexResult>("GET", "/uv", toQuery(params), options, params.apiKey);
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    apiKey?: string
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    const token = apiKey ?? this.apiKey;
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
        if (token !== undefined && token !== "") {
          headers.set(ACCESS_TOKEN_HEADER, sanitizeHeaderValue(token));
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
