/**
 * Zero-dependency TypeScript SDK for the Bandsintown API
 * (`apisguru-apis-bandsintown.com-3.0.0-swagger`).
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
  { method: "GET", path: "/artists/{artistname}", operationId: "artist" },
  { method: "GET", path: "/artists/{artistname}/events", operationId: "artistEvents" },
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
  readonly headers?: Readonly<Record<string, string>>;
  readonly signal?: AbortSignal;
  readonly raw?: boolean;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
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

const DEFAULT_BASE_URL = "https://rest.bandsintown.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

/** Artist information returned by `GET /artists/{artistname}`. */
export interface ArtistData {
  readonly id?: number;
  readonly name: string;
  readonly url: string;
  readonly image_url: string;
  readonly thumb_url: string;
  readonly facebook_page_url: string;
  readonly mbid: string;
  readonly tracker_count: number;
  readonly upcoming_event_count: number;
}

/** One ticket offer attached to an event. */
export interface OfferData {
  readonly type: string;
  readonly url: string;
  readonly status: string;
}

/** Venue of an event. */
export interface VenueData {
  readonly name: string;
  readonly latitude: string;
  readonly longitude: string;
  readonly city: string;
  readonly region: string;
  readonly country: string;
}

/** Event returned by `GET /artists/{artistname}/events`. */
export interface EventData {
  readonly id: string;
  readonly artist_id: string;
  readonly url: string;
  readonly on_sale_datetime: string;
  readonly datetime: string;
  readonly description?: string;
  readonly venue: VenueData;
  readonly offers: readonly OfferData[];
  readonly lineup: readonly string[];
}

/** Date filter accepted by the events endpoint. */
export type EventDateFilter = "upcoming" | "past" | "all" | `${string},${string}`;

const DATE_RANGE = /^\d{4}-\d{2}-\d{2},\d{4}-\d{2}-\d{2}$/;

/**
 * Validate a raw date filter string against the documented values.
 * Accepts `upcoming`, `past`, `all` or a `"YYYY-MM-DD,YYYY-MM-DD"` range.
 */
export function toDateFilter(value: string | undefined): EventDateFilter | undefined {
  if (value === undefined) {
    return undefined;
  }
  if (value === "upcoming" || value === "past" || value === "all") {
    return value;
  }
  if (DATE_RANGE.test(value)) {
    return `${value.split(",")[0]},${value.split(",")[1]}`;
  }
  throw new Error(`Invalid date filter: ${value}`);
}

/** Options for `GET /artists/{artistname}`. */
export interface ArtistOptions {
  /** The artist name, already escaped by the caller when it contains special characters. */
  readonly artistname: string;
  /** The application ID assigned by Bandsintown. */
  readonly appId: string;
  readonly signal?: AbortSignal;
}

/** Options for `GET /artists/{artistname}/events`. */
export interface ArtistEventsOptions extends ArtistOptions {
  /** `upcoming`, `past`, `all` or a `"YYYY-MM-DD,YYYY-MM-DD"` range. */
  readonly date?: EventDateFilter;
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

/** Substitute `{name}` placeholders of an endpoint template, encoding each segment. */
export function fillPath(template: string, params: PathParams = {}): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(String(value));
  });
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
 * Typed client for the Bandsintown API.
 *
 * @example
 * const client = new OrchidClient();
 * const artist = await client.getArtist({ artistname: "Maroon 5", appId: "my-app-id" });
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

  /** `GET /artists/{artistname}` - get artist information. */
  async getArtist(options: ArtistOptions): Promise<ArtistData> {
    return this.request<ArtistData>("GET", "/artists/{artistname}", {
      path: { artistname: options.artistname },
      query: { app_id: options.appId },
      signal: options.signal,
    });
  }

  /** `GET /artists/{artistname}/events` - upcoming, past, all or ranged artist events. */
  async getArtistEvents(options: ArtistEventsOptions): Promise<EventData[]> {
    return this.request<EventData[]>("GET", "/artists/{artistname}/events", {
      path: { artistname: options.artistname },
      query: { app_id: options.appId, date: options.date },
      signal: options.signal,
    });
  }

  /** Execute one OpenAPI operation with retries, timeouts and JSON decoding. */
  async request<T>(method: string, template: string, call: Call = {}): Promise<T> {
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
        if (!headers.has("Accept")) {
          headers.set("Accept", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          signal: controller.signal,
        });

        const text = await response.text();
        const parsed = parseBody(text, response.ok, call.raw === true);

        if (response.ok) {
          return parsed as T;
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
