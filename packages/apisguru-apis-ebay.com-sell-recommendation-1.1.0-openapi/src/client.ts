/**
 * Zero-dependency TypeScript SDK for the eBay Recommendation API
 * (`apisguru-apis-ebay.com-sell-recommendation-1.1.0-openapi`).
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
  { method: "POST", path: "/find", operationId: "findListingRecommendations" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A complex type that returns data related to Promoted Listings bid percentages. */
export interface BidPercentages {
  readonly basis?: string;
  readonly value?: string;
}

/** A complex type that contains recommendations for configuring Promoted Listings campaigns. */
export interface Ad {
  readonly bidPercentages?: readonly BidPercentages[];
  readonly promoteWithAd?: string;
}

/** The AD recommendation and an optional message for one listing. */
export interface MarketingRecommendation {
  readonly ad?: Ad;
  readonly message?: string;
}

/** A listing ID together with its marketing recommendations. */
export interface ListingRecommendation {
  readonly listingId?: string;
  readonly marketing?: MarketingRecommendation;
}

/** The paginated collection of Promoted Listings ad recommendations. */
export interface PagedListingRecommendationCollection {
  readonly href?: string;
  readonly limit?: number;
  readonly listingRecommendations?: readonly ListingRecommendation[];
  readonly next?: string;
  readonly offset?: number;
  readonly prev?: string;
  readonly total?: number;
}

/** The request payload selecting the listing IDs to be reviewed. */
export interface FindListingRecommendationRequest {
  readonly listingIds?: readonly string[];
}

/** A name/value pair describing an error condition. */
export interface ErrorParameter {
  readonly name?: string;
  readonly value?: string;
}

/** The type that defines the fields that can be returned in an error. */
export interface ErrorInfo {
  readonly category?: string;
  readonly domain?: string;
  readonly errorId?: number;
  readonly inputRefIds?: readonly string[];
  readonly longMessage?: string;
  readonly message?: string;
  readonly outputRefIds?: readonly string[];
  readonly parameters?: readonly ErrorParameter[];
  readonly subdomain?: string;
}

/** Query parameters of `POST /find`. */
export interface FindListingRecommendationsParams {
  /** Response filter, e.g. `recommendationTypes:{AD}`. */
  readonly filter?: string;
  /** Maximum number of recommendations per page (max 500). */
  readonly limit?: string;
  /** Number of recommendations skipped before the first returned one. */
  readonly offset?: string;
  /** eBay marketplace of the listed items (required header). */
  readonly marketplaceId: string;
  /** Optional body narrowing the request to specific listing IDs. */
  readonly body?: FindListingRecommendationRequest;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** OAuth2 application/user access token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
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
  /** Overrides the client timeout for this call only. */
  timeoutMs?: number;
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

const DEFAULT_BASE_URL = "https://api.ebay.com/sell/recommendation/v1";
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

/**
 * Typed client for the eBay Recommendation API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.EBAY_ACCESS_TOKEN });
 * const page = await client.findListingRecommendations({ marketplaceId: "EBAY_US" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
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

  /**
   * `POST /find` — Promoted Listings ad recommendations for a seller's listings.
   *
   * Leaving the body empty reviews all active listings (only `RECOMMENDED` items
   * are returned); passing `listingIds` returns data for exactly those listings.
   */
  async findListingRecommendations(
    params: FindListingRecommendationsParams,
    options: RequestOptions = {}
  ): Promise<PagedListingRecommendationCollection> {
    const query: Record<string, QueryValue> = {
      filter: params.filter,
      limit: params.limit,
      offset: params.offset,
    };
    return this.request<PagedListingRecommendationCollection>(
      "POST",
      "/find",
      query,
      { "X-EBAY-C-MARKETPLACE-ID": params.marketplaceId },
      params.body,
      options
    );
  }

  /** Execute a request against a known endpoint path with retries and timeouts. */
  async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue> = {},
    headers: Record<string, string> = {},
    body?: unknown,
    options: RequestOptions = {}
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    const timeout = options.timeoutMs ?? this.timeoutMs;
    const payload = body === undefined ? undefined : JSON.stringify(body);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeout);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const requestHeaders = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          requestHeaders.set(key, sanitizeHeaderValue(value));
        }
        for (const [key, value] of Object.entries(headers)) {
          requestHeaders.set(key, sanitizeHeaderValue(value));
        }
        requestHeaders.set("Accept", "application/json");
        if (payload !== undefined) {
          requestHeaders.set("Content-Type", "application/json");
        }
        if (this.accessToken !== undefined) {
          requestHeaders.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }

        const init: RequestInit = { method, headers: requestHeaders, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchFn(url, init);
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
