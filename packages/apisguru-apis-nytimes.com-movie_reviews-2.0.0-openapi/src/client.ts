/**
 * Zero-dependency TypeScript SDK for the New York Times Movie Reviews API
 * (`apisguru-apis-nytimes.com-movie_reviews-2.0.0-openapi`).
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
  { method: "GET", path: "/critics/{resource-type}.json", operationId: "get_critics_by_resource_type" },
  { method: "GET", path: "/reviews/search.json", operationId: "search_reviews" },
  { method: "GET", path: "/reviews/{resource-type}.json", operationId: "get_reviews_by_resource_type" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Multimedia resource attached to critics and movies. */
export interface MultimediaResource {
  readonly credit?: string;
  readonly height?: number;
  readonly src?: string;
  readonly type?: string;
  readonly width?: number;
}

/** Multimedia block wrapping a single resource. */
export interface Multimedia {
  readonly resource?: MultimediaResource;
}

/** A New York Times film critic. */
export interface Critic {
  readonly bio?: string;
  readonly display_name?: string;
  readonly multimedia?: Multimedia;
  readonly seo_name?: string;
  readonly sort_name?: string;
  readonly status?: string;
}

/** Link block attached to a movie review. */
export interface MovieLink {
  readonly suggested_link_text?: string;
  readonly type?: string;
  readonly url?: string;
}

/** A movie review entry. */
export interface Movie {
  readonly byline?: string;
  readonly critics_pick?: number;
  readonly date_updated?: string;
  readonly display_title?: string;
  readonly headline?: string;
  readonly link?: MovieLink;
  readonly mpaa_rating?: string;
  readonly multimedia?: Multimedia;
  readonly opening_date?: string;
  readonly publication_date?: string;
  readonly summary_short?: string;
}

/** Envelope returned by the critics endpoint. */
export interface CriticsResponse {
  readonly copyright?: string;
  readonly num_results?: number;
  readonly results?: readonly Critic[];
  readonly status?: string;
}

/** Envelope returned by the reviews endpoints. */
export interface MoviesResponse {
  readonly copyright?: string;
  readonly num_results?: number;
  readonly results?: readonly Movie[];
  readonly status?: string;
}

/** `resource-type` path values accepted by `GET /critics/{resource-type}.json`. */
export type CriticResourceType = "all" | "full-time" | "part-time" | (string & {});

/** `resource-type` path values accepted by `GET /reviews/{resource-type}.json`. */
export type ReviewResourceType = "all" | "picks";

/** `order` query values accepted by the reviews endpoints. */
export type ReviewOrder = "by-title" | "by-publication-date" | "by-opening-date";

/** `critics-pick` query values accepted by the search endpoint. */
export type CriticsPick = "Y" | "N";

/** Parameters accepted by {@link OrchidClient.getCritics}. */
export interface CriticsParams {
  resourceType: string;
}

/** Parameters accepted by {@link OrchidClient.searchReviews}. */
export interface SearchReviewsParams {
  query?: string;
  criticsPick?: CriticsPick;
  reviewer?: string;
  publicationDate?: string;
  openingDate?: string;
  offset?: number;
  order?: ReviewOrder;
}

/** Parameters accepted by {@link OrchidClient.getReviews}. */
export interface ReviewsParams {
  resourceType: ReviewResourceType;
  offset?: number;
  order?: ReviewOrder;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the HTTPS server of the OpenAPI document. */
  baseUrl?: string;
  /** NYT developer API key sent as the `api-key` query parameter. */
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

const DEFAULT_BASE_URL = "https://api.nytimes.com/svc/movies/v2";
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

function encodeSegment(value: string): string {
  if (value.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  return encodeURIComponent(value);
}

/**
 * Typed client for the New York Times Movie Reviews API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.NYT_API_KEY });
 * const picks = await client.getReviews({ resourceType: "picks" });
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
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    if (this.apiKey !== undefined && this.apiKey.length > 0 && !url.searchParams.has("api-key")) {
      url.searchParams.set("api-key", this.apiKey);
    }
    return url;
  }

  /** `GET /critics/{resource-type}.json` — list Times film critics. */
  async getCritics(params: CriticsParams, options: RequestOptions = {}): Promise<CriticsResponse> {
    const path = `/critics/${encodeSegment(params.resourceType)}.json`;
    return this.request<CriticsResponse>("GET", path, {}, options);
  }

  /** `GET /reviews/search.json` — search movie reviews by keyword and filters. */
  async searchReviews(
    params: SearchReviewsParams = {},
    options: RequestOptions = {}
  ): Promise<MoviesResponse> {
    return this.request<MoviesResponse>(
      "GET",
      "/reviews/search.json",
      {
        query: params.query,
        "critics-pick": params.criticsPick,
        reviewer: params.reviewer,
        "publication-date": params.publicationDate,
        "opening-date": params.openingDate,
        offset: params.offset,
        order: params.order,
      },
      options
    );
  }

  /** `GET /reviews/{resource-type}.json` — all reviews or current Critics' Picks. */
  async getReviews(params: ReviewsParams, options: RequestOptions = {}): Promise<MoviesResponse> {
    const path = `/reviews/${encodeSegment(params.resourceType)}.json`;
    return this.request<MoviesResponse>(
      "GET",
      path,
      { offset: params.offset, order: params.order },
      options
    );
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
