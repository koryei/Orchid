/**
 * Zero-dependency TypeScript SDK for the New York Times Most Popular API
 * (`apisguru-apis-nytimes.com-most_popular_api-2.0.0-openapi`).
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
  {
    method: "GET",
    path: "/mostemailed/{section}/{time-period}.json",
    operationId: "GET_mostemailed-section-time-period-json",
  },
  {
    method: "GET",
    path: "/mostshared/{section}/{time-period}.json",
    operationId: "GET_mostshared-section-time-period-json",
  },
  {
    method: "GET",
    path: "/mostviewed/{section}/{time-period}.json",
    operationId: "GET_mostviewed-section-time-period-json",
  },
];

/** Section names accepted by the API (the OpenAPI `Section` parameter enum). */
export const SECTIONS = [
  "Arts",
  "Automobiles",
  "Blogs",
  "Books",
  "Business Day",
  "Education",
  "Fashion & Style",
  "Food",
  "Health",
  "Job Market",
  "Magazine",
  "membercenter",
  "Movies",
  "Multimedia",
  "N.Y.%20%2F%20Region",
  "NYT Now",
  "Obituaries",
  "Open",
  "Opinion",
  "Public Editor",
  "Real Estate",
  "Science",
  "Sports",
  "Style",
  "Sunday Review",
  "T Magazine",
  "Technology",
  "The Upshot",
  "Theater",
  "Times Insider",
  "Today’s Paper",
  "Travel",
  "U.S.",
  "World",
  "Your Money",
  "all-sections",
] as const;

/** A section name known to the OpenAPI document. */
export type KnownSection = (typeof SECTIONS)[number];

/** Number of days of content: a day, a week or a month. */
export type TimePeriod = "1" | "7" | "30";

/** The share networks accepted by `shared-types` on the most-shared list. */
export const SHARED_TYPES = [
  "digg",
  "email",
  "facebook",
  "mixx",
  "myspace",
  "permalink",
  "timespeople",
  "twitter",
  "yahoobuzz",
] as const;

/** A share network accepted by the most-shared list. */
export type SharedType = (typeof SHARED_TYPES)[number];

/** Facet fields are either a list of tags, a single tag, or null. */
export type Facet = readonly string[] | string | null;

/** A media item attached to an article. */
export interface MediaItem {
  readonly caption?: string;
  readonly copyright?: string;
  readonly "media-metadata"?: MediaMetadata;
  readonly subtype?: string;
  readonly type?: string;
}

/** Rendition metadata for one media item. */
export interface MediaMetadata {
  readonly format?: string;
  readonly height?: number;
  readonly url?: string;
  readonly width?: number;
}

/** An article as returned by the viewed and shared lists. */
export interface Article {
  readonly abstract?: string;
  readonly byline?: string;
  readonly column?: string;
  readonly des_facet?: Facet;
  readonly geo_facet?: Facet;
  readonly media?: readonly MediaItem[] | string;
  readonly org_facet?: Facet;
  readonly per_facet?: Facet;
  readonly published_date?: string;
  readonly section?: string;
  readonly source?: string;
  readonly title?: string;
  readonly url?: string;
}

/** An article as returned by the emailed list, tagged with its count type. */
export interface ArticleWithCountType extends Article {
  readonly count_type?: string;
}

/** Successful response envelope shared by every operation. */
export interface MostPopularResponse<T> {
  readonly copyright?: string;
  readonly num_results?: number;
  readonly results?: readonly T[];
  readonly status?: string;
}

/** Error envelope returned for invalid parameters. */
export interface MostPopularErrorBody {
  readonly copyright?: string;
  readonly errors?: readonly string[];
  readonly results?: readonly unknown[];
  readonly status?: string;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** Constructor options for {@link MostPopularClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server URL. */
  baseUrl?: string;
  /** NYT API key, sent as the `api-key` query parameter when provided. */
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
  /** Positive integer in a multiple of 20 (the `offset` query parameter). */
  readonly offset?: number;
  /** Share network filter, only honoured by the most-shared list. */
  readonly sharedTypes?: SharedType;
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

const DEFAULT_BASE_URL = "https://api.nytimes.com/svc/mostpopular/v2";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (raw.includes("/") || raw.includes("\\") || raw.includes("..") || /%2e/i.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  if (/[\u0000-\u001f\u007f]/.test(raw)) {
    throw new Error("Control character in path parameter");
  }
  return encodeURIComponent(raw).replace(/%25([0-9A-Fa-f]{2})/g, "%$1");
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

/**
 * Typed client for the NYT Most Popular API.
 *
 * @example
 * const client = new MostPopularClient({ apiKey: process.env.NYT_API_KEY });
 * const viewed = await client.getMostViewed("all-sections", "7");
 */
export class MostPopularClient {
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
  buildUrl(
    path: string,
    pathParams: Record<string, PathValue> = {},
    query?: Record<string, QueryValue>
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    if (this.apiKey !== undefined && this.apiKey.length > 0) {
      url.searchParams.set("api-key", this.apiKey);
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /mostemailed/{section}/{time-period}.json` — most emailed articles. */
  async getMostEmailed(
    section: string,
    timePeriod: TimePeriod,
    options: RequestOptions = {}
  ): Promise<MostPopularResponse<ArticleWithCountType>> {
    return this.request<MostPopularResponse<ArticleWithCountType>>(
      "GET",
      "/mostemailed/{section}/{time-period}.json",
      { section, "time-period": timePeriod },
      { offset: options.offset, "shared-types": undefined },
      options
    );
  }

  /** `GET /mostshared/{section}/{time-period}.json` — most shared articles. */
  async getMostShared(
    section: string,
    timePeriod: TimePeriod,
    options: RequestOptions = {}
  ): Promise<MostPopularResponse<Article>> {
    return this.request<MostPopularResponse<Article>>(
      "GET",
      "/mostshared/{section}/{time-period}.json",
      { section, "time-period": timePeriod },
      { offset: options.offset, "shared-types": options.sharedTypes },
      options
    );
  }

  /** `GET /mostviewed/{section}/{time-period}.json` — most viewed articles. */
  async getMostViewed(
    section: string,
    timePeriod: TimePeriod,
    options: RequestOptions = {}
  ): Promise<MostPopularResponse<Article>> {
    return this.request<MostPopularResponse<Article>>(
      "GET",
      "/mostviewed/{section}/{time-period}.json",
      { section, "time-period": timePeriod },
      { offset: options.offset, "shared-types": undefined },
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    pathParams: Record<string, PathValue>,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams, query);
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

/** Convenience factory mirroring `new MostPopularClient(options)`. */
export function createClient(options: ClientOptions = {}): MostPopularClient {
  return new MostPopularClient(options);
}
