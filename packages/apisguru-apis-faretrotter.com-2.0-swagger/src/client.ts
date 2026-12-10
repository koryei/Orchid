/**
 * Zero-dependency TypeScript SDK for the Faretrotter Travel API
 * (`apisguru-apis-faretrotter.com-2.0-swagger`).
 *
 * Multimodal travel API returning modes of transportation between cities and
 * points of interest. Uses only Web Standards: `fetch`, `URL`, `Headers` and
 * `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/places", operationId: "GET_places" },
  { method: "GET", path: "/routes", operationId: "GET_routes" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters substituted into an endpoint template. */
export type PathParams = Readonly<Record<string, string | number>>;

/** Per-call options shared by every SDK method. */
export interface Call<Body = unknown> {
  readonly path?: PathParams;
  readonly query?: Readonly<Record<string, QueryValue>>;
  readonly body?: Body;
  readonly form?: Readonly<Record<string, QueryValue>>;
  readonly headers?: Readonly<Record<string, string>>;
  readonly signal?: AbortSignal;
  readonly raw?: boolean;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /**
   * API key. It fills the `{apikey}` server template variable when present in
   * `baseUrl` and is otherwise sent as the `ApiKeyAuth` header.
   */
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
  readonly signal?: AbortSignal;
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

const DEFAULT_BASE_URL = "https://api.faretrotter.com/v2.0";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

/** Place metadata for a city or point of interest. */
export interface Place {
  readonly id: string;
  readonly name: string;
  readonly name_long: string;
  readonly city: string;
  readonly region: string;
  readonly country: string;
  readonly type: string;
  readonly slug: string;
  readonly lat: number;
  readonly lng: number;
  readonly geoname_id: string;
}

/** Echo of the parameters the API received. */
export interface RequestEcho {
  readonly environment: string;
  readonly version: string;
  readonly endpoint: string;
  readonly distance_miles: number;
  readonly fields: {
    readonly origin_lat: number;
    readonly origin_lng: number;
    readonly destination_lat: number;
    readonly destination_lng: number;
  };
}

/** Status envelope returned by every response. */
export interface StatusEnvelope {
  readonly code: number;
  readonly message: string;
}

/** Response document of `GET /places`. */
export interface PlacesResponse {
  readonly status: StatusEnvelope;
  readonly request: RequestEcho;
  readonly places: readonly Place[];
}

/** Transportation operator serving a route. */
export interface Operator {
  readonly id: string;
  readonly name: string;
  readonly logo_img: string;
  readonly mode: string;
  readonly code: string;
  readonly attributes: readonly string[];
}

/** One multimodal leg between two places. */
export interface RouteLeg {
  readonly origin_id: string;
  readonly destination_id: string;
  readonly mode: string;
  readonly fare: number;
  readonly duration: number;
  readonly co2: number;
}

/** Response document of `GET /routes`. */
export interface RoutesResponse {
  readonly status: StatusEnvelope;
  readonly request: RequestEcho;
  readonly data: {
    readonly routes: readonly RouteLeg[];
    readonly places: readonly Place[];
    readonly operators: readonly Operator[];
  };
  readonly response: {
    readonly url: string;
    readonly time: number;
  };
}

/** Coordinates describing where a search starts and ends. */
export interface RouteQuery {
  readonly origin_lat: number;
  readonly origin_lng: number;
  readonly destination_lat: number;
  readonly destination_lng: number;
  readonly signal?: AbortSignal;
}

/** Optional filters for `GET /places`. */
export interface PlacesQuery {
  /** Free-text filter forwarded to the places endpoint. */
  readonly q?: string;
  /** Additional query parameters forwarded verbatim. */
  readonly params?: Readonly<Record<string, QueryValue>>;
  readonly signal?: AbortSignal;
}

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

function encodeSegment(key: string, params: PathParams): string {
  const value = params[key];
  if (value === undefined) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  return String(value)
    .split("/")
    .map((part) => encodeURIComponent(part))
    .join("/");
}

/** Substitute `{name}` placeholders of an endpoint template, keeping `/` separators. */
export function fillPath(template: string, params: PathParams = {}): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, key: string) =>
    encodeSegment(key, params)
  );
}

function parseBody(text: string, ok: boolean, raw: boolean): unknown {
  if (raw || text.length === 0) {
    return text;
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
 * Typed client for the Faretrotter Travel API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: "your-key" });
 * const routes = await client.getRoutes({
 *   origin_lat: 52.52,
 *   origin_lng: 13.405,
 *   destination_lat: 48.137,
 *   destination_lng: 11.575,
 * });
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
    this.apiKey = options.apiKey;
    const template = options.baseUrl ?? DEFAULT_BASE_URL;
    this.baseUrl =
      this.apiKey === undefined
        ? template.replace(/\/?\{apikey\}/g, "")
        : template.replace(/\{apikey\}/g, encodeURIComponent(this.apiKey));
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Readonly<Record<string, QueryValue>>): URL {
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
      if (value !== undefined && value !== null) {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /places` - returns possible modes of transportation between two cities. */
  async getPlaces(options: PlacesQuery = {}): Promise<PlacesResponse> {
    return this.request<PlacesResponse>("GET", "/places", {
      query: { q: options.q, ...options.params },
      signal: options.signal,
    });
  }

  /** `GET /routes` - returns multimodal routes between two coordinates. */
  async getRoutes(options: RouteQuery): Promise<RoutesResponse> {
    return this.request<RoutesResponse>("GET", "/routes", {
      query: {
        origin_lat: options.origin_lat,
        origin_lng: options.origin_lng,
        destination_lat: options.destination_lat,
        destination_lng: options.destination_lng,
      },
      signal: options.signal,
    });
  }

  /** Execute one OpenAPI operation with retries, timeouts and JSON decoding. */
  async request<T>(method: string, template: string, call: Call = {}): Promise<T> {
    return (await this.execute(method, template, call)) as T;
  }

  private async execute(method: string, template: string, call: Call): Promise<unknown> {
    const url = this.buildUrl(fillPath(template, call.path), call.query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      call.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        for (const [key, value] of Object.entries(call.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (this.apiKey !== undefined && !headers.has("ApiKeyAuth")) {
          headers.set("ApiKeyAuth", sanitizeHeaderValue(this.apiKey));
        }
        if (!headers.has("Accept")) {
          headers.set("Accept", "application/json");
        }

        let body: string | undefined;
        if (call.form !== undefined && method !== "GET" && method !== "HEAD") {
          const form = new URLSearchParams();
          for (const [key, value] of Object.entries(call.form)) {
            if (value !== undefined && value !== null) {
              form.set(key, String(value));
            }
          }
          body = form.toString();
          headers.set("Content-Type", "application/x-www-form-urlencoded");
        } else if (call.body !== undefined && method !== "GET" && method !== "HEAD") {
          body = JSON.stringify(call.body);
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body,
          signal: controller.signal,
        });

        const text = await response.text();
        const parsed = parseBody(text, response.ok, call.raw === true);

        if (response.ok) {
          return parsed;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${template}`,
          response.status,
          parsed
        );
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
        call.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${template}`);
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
