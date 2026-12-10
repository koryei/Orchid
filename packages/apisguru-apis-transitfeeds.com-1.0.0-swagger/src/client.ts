/**
 * Zero-dependency TypeScript SDK for the TransitFeeds API
 * (`apisguru-apis-transitfeeds.com-1.0.0-swagger`).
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
  { method: "GET", path: "/getFeedVersions", operationId: "getFeedVersions" },
  { method: "GET", path: "/getFeeds", operationId: "getFeeds" },
  { method: "GET", path: "/getLatestFeedVersion", operationId: "getLatestFeedVersion" },
  { method: "GET", path: "/getLocations", operationId: "getLocations" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Per-call options shared by every SDK method. */
export interface Call {
  readonly query?: Readonly<Record<string, QueryValue>>;
  readonly headers?: Readonly<Record<string, string>>;
  readonly signal?: AbortSignal;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Personal TransitFeeds API key sent as the `key` query parameter. */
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

const DEFAULT_BASE_URL = "https://api.transitfeeds.com/v1";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

/** A location (country, state, city) known to TransitFeeds. */
export interface Location {
  readonly id: number;
  readonly pid: number;
  readonly t: string;
  readonly n: string;
  readonly lat: number;
  readonly lng: number;
}

/** A transit feed registered on TransitFeeds. */
export interface Feed {
  readonly id: string;
  readonly ty: "gtfs" | "gtfsrealtime";
  readonly t: string;
  readonly l: Location;
  readonly latest?: { readonly ts: number };
  readonly u?: { readonly d?: string; readonly i?: string };
}

/** A single error or warning attached to a feed version. */
export interface FeedVersionIssue {
  readonly c?: string;
  readonly f?: string;
  readonly l?: string;
  readonly m?: string;
}

/** One imported version of a feed. */
export interface FeedVersion {
  readonly id: string;
  readonly f: Feed;
  readonly ts: number;
  readonly size: number;
  readonly url: string;
  readonly d?: { readonly s?: string; readonly f?: string };
  readonly err?: readonly FeedVersionIssue[];
  readonly warn?: readonly FeedVersionIssue[];
}

/** Paging metadata shared by the list responses. */
export interface PagedResults<T> {
  readonly items: readonly T[];
  readonly input?: string;
  readonly limit?: number;
  readonly numPages?: number;
  readonly page?: number;
  readonly total?: number;
}

/** Response of `GET /getFeedVersions`. */
export interface GetFeedVersionsResponse {
  readonly status: "OK" | "DEPRECATED" | "EMPTYKEY" | "MISSINGINPUT" | "INVALIDINPUT";
  readonly ts?: number;
  readonly msg?: string;
  readonly results?: {
    readonly feeds?: readonly FeedVersion[];
    readonly input?: string;
    readonly limit?: number;
    readonly numPages?: number;
    readonly page?: number;
    readonly total?: number;
  };
}

/** Response of `GET /getFeeds`. */
export interface GetFeedsResponse {
  readonly status: "OK" | "EMPTYKEY" | "MISSINGINPUT" | "INVALIDINPUT";
  readonly ts?: number;
  readonly msg?: string;
  readonly results?: {
    readonly feeds?: readonly Feed[];
    readonly input?: string;
    readonly limit?: number;
    readonly numPages?: number;
    readonly page?: number;
    readonly total?: number;
  };
}

/** Response of `GET /getLatestFeedVersion`. */
export interface GetLatestFeedVersionResponse {
  readonly status: "OK" | "DEPRECATED" | "EMPTYKEY" | "MISSINGINPUT" | "INVALIDINPUT" | "OTHER";
  readonly ts?: number;
  readonly msg?: string;
  readonly results?: {
    readonly feeds?: readonly FeedVersion[];
    readonly input?: string;
    readonly limit?: number;
    readonly numPages?: number;
    readonly page?: number;
    readonly total?: number;
  };
}

/** Response of `GET /getLocations`. */
export interface GetLocationsResponse {
  readonly status: "OK" | "EMPTYKEY" | "MISSINGINPUT" | "INVALIDINPUT";
  readonly ts?: number;
  readonly msg?: string;
  readonly results?: {
    readonly locations?: readonly Location[];
    readonly input?: string;
  };
}

/** Error envelope returned with 401 and 404 responses. */
export interface ApiErrorResponse {
  readonly status?: string;
  readonly ts?: number;
  readonly msg?: string;
}

/** Parameters for `GET /getFeedVersions`. */
export interface GetFeedVersionsParams {
  /** Only return versions of this feed ID (see `/getFeeds`). */
  readonly feed?: string;
  /** Page number of results (default 1). */
  readonly page?: number;
  /** Maximum results per page (default 10). */
  readonly limit?: number;
  /** `1` to include import errors (default 1). */
  readonly err?: 0 | 1;
  /** `1` to include import warnings (default 1). */
  readonly warn?: 0 | 1;
  /** Overrides the client API key for this call. */
  readonly key?: string;
  readonly signal?: AbortSignal;
}

/** Parameters for `GET /getFeeds`. */
export interface GetFeedsParams {
  /** Restrict feeds to this location ID (see `/getLocations`). */
  readonly location?: number;
  /** `1` to include sub-locations, `0` to require a direct match (default 1). */
  readonly descendants?: 0 | 1;
  readonly page?: number;
  readonly limit?: number;
  /** Feed type filter. */
  readonly type?: "gtfs" | "gtfsrealtime";
  readonly key?: string;
  readonly signal?: AbortSignal;
}

/** Parameters for `GET /getLatestFeedVersion`. */
export interface GetLatestFeedVersionParams {
  /** The feed ID to retrieve the latest version for. */
  readonly feed: string;
  readonly key?: string;
  readonly signal?: AbortSignal;
}

/** Parameters for `GET /getLocations`. */
export interface GetLocationsParams {
  readonly key?: string;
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

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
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
 * Typed client for the TransitFeeds API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: "YOUR_API_KEY" });
 * const feeds = await client.getFeeds({ location: 1, limit: 5 });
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

  private authKey(override?: string): string {
    const key = override ?? this.apiKey;
    if (key === undefined || key.length === 0) {
      throw new Error("Missing API key: pass apiKey to the client or key to the call");
    }
    return key;
  }

  /** `GET /getFeedVersions` - retrieve a list of versions of specified (or all) feeds. */
  async getFeedVersions(params: GetFeedVersionsParams = {}): Promise<GetFeedVersionsResponse> {
    return this.request<GetFeedVersionsResponse>("GET", "/getFeedVersions", {
      query: {
        key: this.authKey(params.key),
        feed: params.feed,
        page: params.page,
        limit: params.limit,
        err: params.err,
        warn: params.warn,
      },
      signal: params.signal,
    });
  }

  /** `GET /getFeeds` - retrieve a list of feeds. */
  async getFeeds(params: GetFeedsParams = {}): Promise<GetFeedsResponse> {
    return this.request<GetFeedsResponse>("GET", "/getFeeds", {
      query: {
        key: this.authKey(params.key),
        location: params.location,
        descendants: params.descendants,
        page: params.page,
        limit: params.limit,
        type: params.type,
      },
      signal: params.signal,
    });
  }

  /** `GET /getLatestFeedVersion` - download URL of the latest feed version. */
  async getLatestFeedVersion(
    params: GetLatestFeedVersionParams
  ): Promise<GetLatestFeedVersionResponse> {
    return this.request<GetLatestFeedVersionResponse>("GET", "/getLatestFeedVersion", {
      query: { key: this.authKey(params.key), feed: params.feed },
      signal: params.signal,
    });
  }

  /** `GET /getLatestFeedVersion` resolving the 302 redirect to the download URL. */
  async getLatestFeedVersionUrl(params: GetLatestFeedVersionParams): Promise<string | null> {
    const url = this.buildUrl("/getLatestFeedVersion", {
      key: this.authKey(params.key),
      feed: params.feed,
    });
    const headers = new Headers({ Accept: "application/json" });
    const response = await this.fetchFn(url, {
      method: "GET",
      headers,
      signal: params.signal,
    });
    if (response.status === 301 || response.status === 302) {
      return response.headers.get("Location");
    }
    if (response.ok) {
      const payload = (await response.json()) as GetLatestFeedVersionResponse;
      let resolved: string | null = null;
      for (const version of payload.results?.feeds ?? []) {
        resolved = version.url;
      }
      return resolved;
    }
    throw new ApiError(
      `HTTP ${response.status} for GET /getLatestFeedVersion`,
      response.status,
      await response.text()
    );
  }

  /** `GET /getLocations` - retrieve a list of locations. */
  async getLocations(params: GetLocationsParams = {}): Promise<GetLocationsResponse> {
    return this.request<GetLocationsResponse>("GET", "/getLocations", {
      query: { key: this.authKey(params.key) },
      signal: params.signal,
    });
  }

  /** Execute one OpenAPI operation with retries, timeouts and JSON decoding. */
  async request<T>(method: string, template: string, call: Call = {}): Promise<T> {
    const url = this.buildUrl(template, call.query);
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
        const parsed = parseBody(text, response.ok);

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
